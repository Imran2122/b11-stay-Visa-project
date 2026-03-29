import { BsFingerprint } from "react-icons/bs";
import { GrUserAdmin } from "react-icons/gr";
import MenuItem from ".//MenuItem";
import useRole from "../../../hooks/useRole";
import HostModal from "../../Modal/HostModal";
import { useState } from "react";

import toast from "react-hot-toast";
import useAuth from "../../../hooks/useAuth";
import useAxiosSecure from "../../../hooks/useAxiosSecure";

const GuestMenu = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { user } = useAuth();
   const axiosSecure = useAxiosSecure();

  const closeModal = () => {
    setIsModalOpen(false);
  };

  const modalHandle = async () => {
    console.log("a want to be a host");

    try {
      const currentUser = {
        email: user.email,
        role: "guest",
        status: "Requested",
      };

      const { data } = await axiosSecure.put(`/user`, currentUser);

      if (data.modifiedCount > 0) {
        toast.success("Success! Please wait for Amin Confirmation");
      } else {
        toast.success("Success! Please wait for Amin Approval");
      }
      console.log(data);
    } catch (error) {
      toast.error(error.message);
    } finally {
      closeModal();
    }
  };
  const { role } = useRole();
  return (
    <>
      <MenuItem
        icon={BsFingerprint}
        label="My Bookings"
        address="my-bookings"
      />

      {role === "guest" && (
        <div
          onClick={() => setIsModalOpen(true)}
          className="flex items-center px-4 py-2 mt-5  transition-colors duration-300 transform text-gray-600  hover:bg-gray-300   hover:text-gray-700 cursor-pointer"
        >
          <GrUserAdmin className="w-5 h-5" />

          <span className="mx-4 font-medium">Become A Host</span>
        </div>
      )}

      <HostModal
        isOpen={isModalOpen}
        closeModal={closeModal}
        modalHandle={modalHandle}
      ></HostModal>
    </>
  );
};

export default GuestMenu;
