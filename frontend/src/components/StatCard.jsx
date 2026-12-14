export default function StatCard({ label, value, icon: Icon, tone = "default", sub }) {
  const toneStyles = {
    default: "bg-white",
    high: "bg-white border-l-4 border-l-risk-high",
  };
  return (
    <div className={`rounded-xl2 border border-surface-border shadow-soft p-5 ${toneStyles[tone]}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-ink-500 font-medium">{label}</span>
        {Icon && (
          <div className="w-8 h-8 rounded-lg bg-brand-50 flex items-center justify-center">
            <Icon size={16} className="text-brand-600" />
          </div>
        )}
      </div>
      <div className="text-2xl font-display font-bold text-ink-900">{value}</div>
      {sub && <div className="text-xs text-ink-500 mt-1">{sub}</div>}
    </div>
  );
}
