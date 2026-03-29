import { Outlet } from "react-router-dom";
import Sidebar from "../components/Dashboard/Sidebar";

const DashboardLayout = () => {
  return (
    <div className="relative min-h-screen md:flex">
      {/* side bar */}
      <div>
        <Sidebar/>
      </div>
      {/* outlet */}
      <div className="flex-1 md:ml-64">
        <div className="p-5"></div>
        <Outlet />
      </div>
    </div>
  );
};

export default DashboardLayout;
