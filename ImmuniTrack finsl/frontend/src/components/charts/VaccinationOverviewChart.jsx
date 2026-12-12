import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";

export default function VaccinationOverviewChart({ completed = 0, pending = 0, missed = 0, late = 0 }) {
  const data = [
    { name: "Completed", value: completed, fill: "#16794F" },
    { name: "Pending", value: pending, fill: "#94A39B" },
    { name: "Late", value: late, fill: "#B4780A" },
    { name: "Missed", value: missed, fill: "#C4392B" },
  ];
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ left: -20 }}>
        <CartesianGrid vertical={false} stroke="#E5E9E4" />
        <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#5C6B63" }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 12, fill: "#5C6B63" }} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #E5E9E4", fontSize: 13 }} />
        <Bar dataKey="value" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
