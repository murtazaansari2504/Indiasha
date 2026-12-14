import { Check, X, Clock, Circle } from "lucide-react";

const STATUS_META = {
  completed: { icon: Check, color: "text-brand-600 bg-brand-50 border-brand-200" },
  missed: { icon: X, color: "text-risk-high bg-risk-highBg border-risk-high/20" },
  next_due: { icon: Clock, color: "text-risk-medium bg-risk-mediumBg border-risk-medium/30 ring-2 ring-risk-medium/20" },
  upcoming: { icon: Circle, color: "text-ink-300 bg-white border-surface-border" },
};

export default function VaccinationTimeline({ timeline = [] }) {
  return (
    <div className="flex overflow-x-auto gap-0 pb-2">
      {timeline.map((item, i) => {
        const meta = STATUS_META[item.status] || STATUS_META.upcoming;
        const Icon = meta.icon;
        return (
          <div key={i} className="flex items-center flex-shrink-0">
            <div className="flex flex-col items-center gap-1.5 w-20">
              <div className={`w-8 h-8 rounded-full border flex items-center justify-center ${meta.color}`}>
                <Icon size={14} />
              </div>
              <span className="text-[11px] text-ink-500 text-center leading-tight">{item.vaccine}</span>
            </div>
            {i < timeline.length - 1 && <div className="w-6 h-px bg-surface-border mb-5" />}
          </div>
        );
      })}
    </div>
  );
}
