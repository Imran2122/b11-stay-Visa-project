import AdminStatistics from "../../../components/Statistics/AdminStatistics";
import GuestStatistics from "../../../components/Statistics/GuestStatistics";
import HostStatistics from "../../../components/Statistics/HostStatistics";
import useRole from "../../../hooks/useRole";

const Statistics = () => {
  const { role, isLoading } = useRole();
  return (
    <div>
      <h2>Statics:{role}</h2>
      {role==='admin' && <AdminStatistics></AdminStatistics>}
      {role==='host' && <HostStatistics></HostStatistics>}
      {role==='guest' && <GuestStatistics></GuestStatistics>}

    </div>
  );
};

export default Statistics;
