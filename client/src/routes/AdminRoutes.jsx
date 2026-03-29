/* eslint-disable react/prop-types */
import { Navigate } from "react-router-dom";
import LoadingSpinner from "../components/Shared/LoadingSpinner";
import useRole from "../hooks/useRole";

const AdminRoutes = ({ children }) => {
  const { role, isLoading } = useRole();

  if (isLoading) return <LoadingSpinner></LoadingSpinner>;

  if (role === "admin") return children;
  return <Navigate to="/dashboard" />;
};

export default AdminRoutes;
