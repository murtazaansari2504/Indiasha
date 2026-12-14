import { useNavigate } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";

const POINTS = [
  "See exactly which children to visit first, every morning.",
  "No technical jargon — just a risk level and a next action.",
  "Works on your phone in the field, or a shared tablet at the sub-centre.",
  "Every follow-up and vaccination outcome is saved automatically.",
];

export default function ForAsha() {
  const navigate = useNavigate();
  return (
    <section className="max-w-3xl mx-auto px-5 sm:px-8 py-16">
      <h1 className="font-display font-bold text-3xl text-ink-900 mb-4">Built for ASHA Workers</h1>
      <p className="text-ink-500 mb-8">
        INDIAsha was designed around one job: helping you decide, quickly, which child to follow up
        with next. No dashboards to interpret, no extra training required.
      </p>
      <div className="flex flex-col gap-3 mb-10">
        {POINTS.map((p) => (
          <div key={p} className="flex items-start gap-3">
            <CheckCircle2 size={18} className="text-brand-600 mt-0.5 flex-shrink-0" />
            <p className="text-ink-700 text-sm">{p}</p>
          </div>
        ))}
      </div>
      <button
        onClick={() => navigate("/login")}
        className="bg-brand-600 hover:bg-brand-700 text-white font-semibold px-6 py-3 rounded-lg transition-colors"
      >
        Log in to your dashboard
      </button>
    </section>
  );
}
