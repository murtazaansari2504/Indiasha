import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";

export default function WeeklyActivityChart({ data = [] }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={{ left: -20 }}>
        <CartesianGrid vertical={false} stroke="#E5E9E4" />
        <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#5C6B63" }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 12, fill: "#5C6B63" }} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #E5E9E4", fontSize: 13 }} />
        <Line type="monotone" dataKey="visits" stroke="#16794F" strokeWidth={2.5} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
