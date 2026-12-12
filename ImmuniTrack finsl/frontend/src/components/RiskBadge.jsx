const STYLES = {
  High: "text-risk-high bg-risk-highBg",
  Medium: "text-risk-medium bg-risk-mediumBg",
  Low: "text-risk-low bg-risk-lowBg",
};

export default function RiskBadge({ level, className = "" }) {
  const style = STYLES[level] || STYLES.Low;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${style} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {level} Risk
    </span>
  );
}
