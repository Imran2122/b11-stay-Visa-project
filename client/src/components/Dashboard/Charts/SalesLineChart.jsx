import { useEffect, useState } from "react";
import { Chart } from "react-google-charts";
import LoadingSpinner from "../../Shared/LoadingSpinner";

const options = {
  title: "Sales Over Time",
  curveType: "function",
  legend: { position: "bottom" },
  series: [{ color: "#F43F5E" }],
};

const SalesLineChart = ({ data = [] }) => {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setTimeout(() => setLoading(false), 500);
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <>
      {data?.length > 1 ? (
        <Chart
          chartType="LineChart"
          width="100%"
          height="400px"
          data={data}
          options={options}
        />
      ) : (
        <p className="text-center text-red-500">Not Enough Data</p>
      )}
    </>
  );
};

export default SalesLineChart;
