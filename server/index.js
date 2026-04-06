const express = require("express");
const nodemailer = require("nodemailer");
const app = express();
require("dotenv").config();
const cors = require("cors");
const stripe = require("stripe")(process.env.VITE_Secret_key);
const cookieParser = require("cookie-parser");
// const { Resend } = require("resend");
const {
  MongoClient,
  ServerApiVersion,
  ObjectId,
  Timestamp,
} = require("mongodb");
const jwt = require("jsonwebtoken");

const port = process.env.PORT || 8000;

// const key = "";
// const resend = new Resend(key);

// middleware
const corsOptions = {
  origin: ["http://localhost:5173", "http://localhost:5174"],
  credentials: true,
  optionSuccessStatus: 200,
};
app.use(cors(corsOptions));

app.use(express.json());
app.use(cookieParser());

// sent Email
// const sentEmail = (emailAddress, emailData) => {
//   const transporter = nodemailer.createTransport({
//     service: "gmail",
//     host: "smtp.gmail.com",
//     port: 587,
//     secure: false, // use STARTTLS (upgrade connection to TLS after connecting)
//     auth: {
//       user: process.env.TRANSPORTER_EMAIL,
//       pass: process.env.TRANSPORTER_PASS,
//     },
//   });

//   transporter.verify(function (error, success) {
//     if (error) {
//       console.log(error);
//     } else {
//       console.log("server is Ready to Take out message");
//     }
//   });

//   const mailBody = {
//     from: `"stayvisa" <${process.env.TRANSPORTER_EMAIL}>`, // sender address
//     to: "emailAddress", // list of recipients
//     subject: emailData.subject, // subject line

//     html: emailData.message, // HTML body
//   };

//   try {
//     transporter.verify();
//     console.log("Server is ready to take our messages");
//   } catch (err) {
//     console.error("Verification failed:", err);
//   }

//   transporter.sendMail(mailBody, (error, info) => {
//     if (error) {
//       console.log(error);
//     } else {
//       console.log("Message sent:", info.messageId);
//     }
//   });

//   console.log("Message sent: %s", info.messageId);
//   // Preview URL is only available when using an Ethereal test account
//   console.log("Preview URL: %s", nodemailer.getTestMessageUrl(info));
// };
const sentEmail = async (emailAddress, emailData) => {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.TRANSPORTER_EMAIL,
      pass: process.env.TRANSPORTER_PASS,
    },
  });

  const mailBody = {
    from: `"stayvisa" <${process.env.TRANSPORTER_EMAIL}>`,
    to: emailAddress,
    subject: emailData.subject,
    html: emailData.message,
  };

  try {
    const info = await transporter.sendMail(mailBody);
    console.log("✅ Message sent:", info.messageId);
  } catch (error) {
    console.error("❌ Email error:", error);
  }
};

// Verify Token Middleware
const verifyToken = async (req, res, next) => {
  const token = req.cookies?.token;
  console.log(token);
  if (!token) {
    return res.status(401).send({ message: "unauthorized access" });
  }
  jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, (err, decoded) => {
    if (err) {
      console.log(err);
      return res.status(401).send({ message: "unauthorized access" });
    }
    req.user = decoded;
    next();
  });
};

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.cjsxoye.mongodb.net/?appName=Cluster0`;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    const roomCollection = client.db("stayvista").collection("rooms");
    const userCollection = client.db("stayvista").collection("users");
    const bookingsCollection = client.db("stayvista").collection("bookings");

    //admin verification
    const verifyAdmin = async (req, res, next) => {
      const user = req.user;
      const query = { email: user?.email };
      const result = await userCollection.findOne(query);

      if (!result || result?.role !== "admin") {
        return res.status(403).send({ message: "forbidden Access" });
      }

      next();
    };

    //host verification
    const verifyHost = async (req, res, next) => {
      const user = req.user;
      const query = { email: user?.email };
      const result = await userCollection.findOne(query);

      if (!result || result?.role !== "host") {
        return res.status(403).send({ message: "forbidden Access" });
      }

      next();
    };

    // auth related api
    app.post("/jwt", async (req, res) => {
      const user = req.body;
      const token = jwt.sign(user, process.env.ACCESS_TOKEN_SECRET, {
        expiresIn: "365d",
      });
      res
        .cookie("token", token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
        })
        .send({ success: true });
    });
    // Logout
    app.get("/logout", async (req, res) => {
      try {
        res
          .clearCookie("token", {
            maxAge: 0,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
          })
          .send({ success: true });
        console.log("Logout successful");
      } catch (err) {
        res.status(500).send(err);
      }
    });

    // payment system
    app.post("/create-payment-intent", verifyToken, async (req, res) => {
      const price = req.body.price;
      const priceInCent = parseFloat(price) * 100;
      if (!price || priceInCent < 1) return;
      //generate client secret
      const { client_secret } = await stripe.paymentIntents.create({
        amount: priceInCent,
        currency: "usd",
        automatic_payment_methods: { enabled: true },
      });

      //sent clint secret as response

      res.status(200).send({
        clientSecret: client_secret,
      });
    });

    // user data save
    app.put("/user", async (req, res) => {
      const user = req.body;
      const query = { email: user?.email };

      //check if exist in db if not exist go to const option = { upsert: true };then next  this line
      const isExist = await userCollection.findOne(query);
      if (isExist) {
        if (user.status === "Requested") {
          const result = await userCollection.updateOne(query, {
            $set: { status: user?.status },
          });
          return res.send(result);
        } else {
          return res.send(isExist);
        }
      }

      const option = { upsert: true };

      const updateDoc = {
        $set: {
          ...user,
          timestamp: Date.now(),
        },
      };

      const result = await userCollection.updateOne(query, updateDoc, option);
      sentEmail(user?.email, {
        subject: "Welcome To StatVisa ",
        message: `Browse Room and booking them. `,
      });

      res.send(result);
    });

    //get user for role
    app.get("/user/:email", async (req, res) => {
      const email = req.params.email;
      const result = await userCollection.findOne({ email });
      res.send(result);
    });

    //update the user role patch  part 3---3
    app.patch("/users/update/:email", async (req, res) => {
      const email = req.params.email;
      const user = req.body;
      const query = { email };
      const updateDoc = {
        $set: { ...user, timestamp: Date.now() },
      };
      const result = await userCollection.updateOne(query, updateDoc);
      res.send(result);
    });

    //get all user From DB

    app.get("/users", verifyToken, verifyAdmin, async (req, res) => {
      const result = await userCollection.find().toArray();
      res.send(result);
    });

    // get room collection
    app.get("/rooms", async (req, res) => {
      const category = req.query.category;
      let query = {};
      if (category && category !== "null") query = { category };
      const result = await roomCollection.find(query).toArray();
      res.send(result);
    });

    // get single  room collection
    app.get("/room/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await roomCollection.findOne(query);
      res.send(result);
    });

    //my-listing get all room for the guest
    app.get("/my-listings/:email", async (req, res) => {
      const email = req.params.email;
      let query = { "host.email": email };
      const result = await roomCollection.find(query).toArray();
      res.send(result);
    });

    //delete

    app.delete("/room/:id", verifyToken, verifyHost, async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await roomCollection.deleteOne(query);
      res.send(result);
    });

    //save to room

    app.post("/room", verifyToken, verifyHost, async (req, res) => {
      const roomData = req.body;
      const result = await roomCollection.insertOne(roomData);
      res.send(result);
    });

    // booking collection Save
    app.post("/booking", verifyToken, async (req, res) => {
      const bookingData = req.body;

      const result = await bookingsCollection.insertOne(bookingData);
      // sent Email to Guest
      sentEmail(bookingData?.guest?.email, {
        subject: "booking Successfully",
        message: `You Are Booing Successfully Booking  A room StayVisa .transaction id:${bookingData.transactionId}`,
      });
      // sent Email to host
      sentEmail(bookingData?.host?.email, {
        subject: "your room Got Booked",
        message: `Get Ready toWelcome ${bookingData.transactionId}`,
      });

      res.send(result);
    });

    //update room status

    app.patch("/room/status/:id", async (req, res) => {
      const id = req.params.id;
      const status = req.body.status;
      // change room availability status
      const query = { _id: new ObjectId(id) };
      const updateDoc = {
        $set: { booked: status },
      };
      const result = await roomCollection.updateOne(query, updateDoc);
      res.send(result);
    });

    //get all booking for the guest
    app.get("/my-bookings/:email", verifyToken, async (req, res) => {
      const email = req.params.email;
      const query = { "guest.email": email };
      const result = await bookingsCollection.find(query).toArray();
      res.send(result);
    });

    //delete booking

    app.delete("/booking/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await bookingsCollection.deleteOne(query);
      res.send(result);
    });

    //get all Booking For a host
    app.get(
      "/manage-bookings/:email",
      verifyToken,
      verifyHost,
      async (req, res) => {
        const email = req.params.email;
        const query = { "host.email": email };
        const result = await bookingsCollection.find(query).toArray();
        console.log(result);
        res.send(result);
      },
    );
    // admin statics

    app.get("/admin-stat", verifyToken, verifyAdmin, async (req, res) => {
      const bookingDetails = await bookingsCollection
        .find(
          {},
          {
            projection: {
              date: 1,
              price: 1,
            },
          },
        )
        .toArray();

      const totalPrice = bookingDetails.reduce(
        (sum, booking) => sum + booking.price,
        0,
      );

      const chartData = bookingDetails.map((booking) => {
        const day = new Date(booking.date).getDate();
        const month = new Date(booking.date).getMonth() + 1;

        const data = [`${day} /${month}`, booking?.price];
        return data;
      });

      chartData.unshift(["Day", "Sales"]);
      // chartData.splice(0,0,["Day","Sales"])

      const totalUser = await userCollection.countDocuments();
      const totalRooms = await roomCollection.countDocuments();
      console.log(bookingDetails);
      // res.send(bookingDetails);
      res.send({
        totalUser,
        totalRooms,
        totalBooking: bookingDetails.length,
        totalPrice,
        chartData,
      });
    });

    // Host statics
    app.get("/host-stat", verifyToken, verifyHost, async (req, res) => {
      const { email } = req.user;
      const bookingDetails = await bookingsCollection
        .find(
          { "host.email": email },
          {
            projection: {
              date: 1,
              price: 1,
            },
          },
        )
        .toArray();

      const totalPrice = bookingDetails.reduce(
        (sum, booking) => sum + booking.price,
        0,
      );
      const { timestamp } = await userCollection.findOne(
        { email },
        { projection: { timestamp: 1 } },
      );

      const chartData = bookingDetails.map((booking) => {
        const day = new Date(booking.date).getDate();
        const month = new Date(booking.date).getMonth() + 1;

        const data = [`${day} /${month}`, booking?.price];
        return data;
      });

      chartData.unshift(["Day", "Sales"]);
      // chartData.splice(0,0,["Day","Sales"])

      const totalRooms = await roomCollection.countDocuments({
        "host.email": email,
      });
      console.log(bookingDetails);
      // res.send(bookingDetails);
      res.send({
        totalRooms,
        totalBooking: bookingDetails.length,
        totalPrice,
        chartData,
        hostSince: timestamp,
      });
    });

    // guest statics
    app.get("/guest-stat", verifyToken, async (req, res) => {
      const { email } = req.user;
      const bookingDetails = await bookingsCollection
        .find(
          { "guest.email": email },
          {
            projection: {
              date: 1,
              price: 1,
            },
          },
        )
        .toArray();

      const totalPrice = bookingDetails.reduce(
        (sum, booking) => sum + booking.price,
        0,
      );
      const { timestamp } = await userCollection.findOne(
        { email },
        { projection: { timestamp: 1 } },
      );

      const chartData = bookingDetails.map((booking) => {
        const day = new Date(booking.date).getDate();
        const month = new Date(booking.date).getMonth() + 1;

        const data = [`${day} /${month}`, booking?.price];
        return data;
      });

      chartData.unshift(["Day", "Sales"]);
      // chartData.splice(0,0,["Day","Sales"])

      console.log(bookingDetails);
      // res.send(bookingDetails);
      res.send({
        totalBooking: bookingDetails.length,
        totalPrice,
        chartData,
        guestSince: timestamp,
      });
    });

    // update room data

    app.put("/room/update/:id", verifyToken, verifyHost, async (req, res) => {
      const id = req.params.id;
      const roomData = req.body;

      const query = { _id: new ObjectId(id) };

      const updateDoc = {
        $set: {
          ...roomData,
        },
      };

      const result = await roomCollection.updateOne(query, updateDoc);
      res.send(result);
    });

    // test Email
    // app.get("/email", async (req, res) => {
    //   const { data, error } = await resend.emails.send({
    //     from: "stayvisa <onboarding@resend.dev>",
    //     to: ["imranhasanbd212@gmail.com"],
    //     subject: "Hello World",
    //     html: "<strong>It works!</strong>",
    //   });

    //   if (error) {
    //     return console.error({ error });
    //   }
    //   res.send({data})
    // });

    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!",
    );
  } finally {
    // Ensures that the client will close when you finish/error
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Hello from StayVista Server..");
});

app.listen(port, () => {
  console.log(`StayVista is running on port ${port}`);
});
