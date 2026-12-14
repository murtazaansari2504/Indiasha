// Signature element: a radial "risk ring" reused across dashboard, priority list,
// and child cards so the dropout-probability output always reads the same way.
const COLORS = { High: "#C4392B", Medium: "#B4780A", Low: "#16794F" };

export default function RiskRing({ probability = 0, level = "Low", size = 56, strokeWidth = 5 }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(1, probability));
  const offset = circumference * (1 - pct);
  const color = COLORS[level] || COLORS.Low;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="#E5E9E4" strokeWidth={strokeWidth} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <span className="absolute text-[13px] font-bold font-display text-ink-900">
        {Math.round(pct * 100)}%
      </span>
    </div>
  );
}
