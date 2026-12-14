import { useNavigate } from "react-router-dom";
import { MapPin } from "lucide-react";
import RiskBadge from "./RiskBadge";
import RiskRing from "./RiskRing";

export default function ChildCard({ child }) {
  const navigate = useNavigate();
  const targetId = child?.child_id || child?._id || child?.id;
  const displayName = child?.name || child?.child_name || "Child";
  const displayDue = child?.next_vaccine_due_month || child?.due_date || "Month 6";

  return (
    <div
      onClick={() => targetId && navigate(`/app/children/${targetId}`)}
      className="rounded-xl2 border border-surface-border bg-white shadow-soft p-4 cursor-pointer hover:shadow-card transition-shadow"
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="font-display font-semibold text-ink-900">{displayName}</div>
          <div className="text-xs text-ink-500">{targetId} · {child?.age ?? 6} mo · {child?.sex || "Male"}</div>
        </div>
        <RiskRing probability={child?.dropout_probability} level={child?.risk_level} size={44} strokeWidth={4} />
      </div>
      <div className="flex items-center justify-between">
        <RiskBadge level={child?.risk_level} />
        <span className="text-xs text-ink-500 flex items-center gap-1">
          <MapPin size={12} /> {child?.area_type || "Urban"}
        </span>
      </div>
      <div className="mt-3 pt-3 border-t border-surface-border text-xs text-ink-500 flex justify-between">
        <span>Next dose due</span>
        <span className="font-medium text-ink-700">{displayDue}</span>
      </div>
    </div>
  );
}
