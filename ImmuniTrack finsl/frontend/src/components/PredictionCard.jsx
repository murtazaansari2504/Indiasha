import { User, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import RiskBadge from "./RiskBadge";
import RiskRing from "./RiskRing";

const ACTION_COPY = {
  High: "Prioritize this child for timely ASHA follow-up. Reach out before the next due date.",
  Medium: "Keep this child on your radar. A gentle reminder near the due date can help.",
  Low: "No immediate action needed. Continue routine tracking.",
};

export default function PredictionCard({ name, childId, prediction }) {
  const navigate = useNavigate();
  return (
    <div className="rounded-xl2 border border-surface-border bg-white shadow-card p-6 max-w-md w-full mx-auto text-center">
      <div className="w-12 h-12 rounded-full bg-brand-50 flex items-center justify-center mx-auto mb-3">
        <User size={20} className="text-brand-600" />
      </div>
      <h3 className="font-display font-semibold text-lg text-ink-900">{name}</h3>
      <p className="text-xs text-ink-500 mb-5">{childId}</p>

      <div className="flex justify-center mb-4">
        <RiskRing probability={prediction.dropout_probability} level={prediction.risk_level} size={96} strokeWidth={8} />
      </div>

      <div className="flex justify-center mb-4">
        <RiskBadge level={prediction.risk_level} />
      </div>

      <p className="text-sm text-ink-700 bg-surface rounded-lg p-3 mb-6">
        {ACTION_COPY[prediction.risk_level]}
      </p>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={() => navigate(`/app/children/${childId}`)}
          className="flex-1 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5"
        >
          Open Child Profile <ArrowRight size={15} />
        </button>
        <button
          onClick={() => navigate("/app/priority")}
          className="flex-1 border border-surface-border hover:bg-surface text-ink-700 text-sm font-semibold py-2.5 rounded-lg transition-colors"
        >
          Back to Priority List
        </button>
      </div>
    </div>
  );
}
