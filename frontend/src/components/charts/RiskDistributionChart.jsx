import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";

export default function RiskDistributionChart({ high = 0, medium = 0, low = 0 }) {
  const data = [
    { name: "High", value: high, color: "#C4392B" },
    { name: "Medium", value: medium, color: "#B4780A" },
    { name: "Low", value: low, color: "#16794F" },
  ];
  const total = high + medium + low;

  if (total === 0) {
    return <p className="text-sm text-ink-500 text-center py-10">No children registered yet.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={80} paddingAngle={3}>
          {data.map((d) => (
            <Cell key={d.name} fill={d.color} stroke="none" />
          ))}
        </Pie>
        <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #E5E9E4", fontSize: 13 }} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: "#5C6B63" }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
