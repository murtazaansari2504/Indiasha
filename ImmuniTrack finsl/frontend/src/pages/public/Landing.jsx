import { useNavigate } from "react-router-dom";
import {
  ArrowRight, Brain, ListOrdered, Syringe, PhoneCall,
  UserPlus, ScanSearch, ClipboardCheck, Award, BookOpen, FileText, Bot,
} from "lucide-react";
import RiskBadge from "../../components/RiskBadge";
import RiskRing from "../../components/RiskRing";

const WORKFLOW = [
  { icon: UserPlus, title: "Register", desc: "Add a child's basic and immunisation details." },
  { icon: ScanSearch, title: "Predict", desc: "The model estimates dropout risk instantly." },
  { icon: ListOrdered, title: "Prioritize", desc: "High-risk children rise to the top of your list." },
  { icon: PhoneCall, title: "Follow Up", desc: "Visit or call the family before the due date." },
  { icon: ClipboardCheck, title: "Complete", desc: "Record the outcome and close the loop." },
];

const FEATURES = [
  { icon: Brain, title: "AI Risk Prediction", desc: "A trained model turns each child's history into a clear dropout probability — no guesswork." },
  { icon: ListOrdered, title: "Smart Prioritization", desc: "Your day starts with the children who need you most, ranked automatically." },
  { icon: Syringe, title: "Vaccination Tracking", desc: "Doses completed, late, missed, and remaining — always up to date." },
  { icon: Award, title: "Action-Oriented Follow-up", desc: "Every risk score comes with a next step, not just a number." },
];

const PREVIEW_CHILDREN = [
  { name: "Aarav Kumar", id: "CH-260847213", risk: "High", prob: 0.87, vaccine: "DPT Booster-1", due: "2 days" },
  { name: "Meera Devi", id: "CH-260812904", risk: "Medium", prob: 0.52, vaccine: "Measles-Rubella-2", due: "5 days" },
  { name: "Ishaan Rao", id: "CH-260895512", risk: "High", prob: 0.79, vaccine: "OPV Booster", due: "Today" },
];

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div>
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 sm:pt-20 pb-16 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <span className="inline-block text-xs font-semibold text-brand-700 bg-brand-50 px-3 py-1.5 rounded-full mb-5">
            Built for ASHA workers
          </span>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-ink-900 leading-tight tracking-tight mb-5">
            Prevent Immunisation Dropout Before It Happens
          </h1>
          <p className="text-ink-500 text-base sm:text-lg mb-8 max-w-lg">
            INDIAsha uses AI-powered risk prediction to help ASHA workers identify children
            who may miss their next vaccination — and prioritize timely follow-ups before it's too late.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => navigate("/login")}
              className="bg-brand-600 hover:bg-brand-700 text-white font-semibold px-6 py-3 rounded-lg transition-colors flex items-center gap-2"
            >
              Get Started <ArrowRight size={16} />
            </button>
            <a
              href="#how-it-works"
              className="border border-surface-border hover:bg-white text-ink-700 font-semibold px-6 py-3 rounded-lg transition-colors"
            >
              How It Works
            </a>
          </div>
        </div>

        {/* Dashboard preview */}
        <div className="rounded-xl2 border border-surface-border bg-white shadow-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs text-ink-500">Today's Priority</p>
              <p className="font-display font-semibold text-ink-900">3 children need follow-up</p>
            </div>
            <span className="text-xs font-semibold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-full">Live</span>
          </div>
          <div className="flex flex-col gap-3">
            {PREVIEW_CHILDREN.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-xl border border-surface-border p-3">
                <RiskRing probability={c.prob} level={c.risk} size={42} strokeWidth={4} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-ink-900 truncate">{c.name}</p>
                  <p className="text-xs text-ink-500">{c.vaccine} · due {c.due}</p>
                </div>
                <RiskBadge level={c.risk} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-5 sm:px-8 py-16 border-t border-surface-border">
        <h2 className="font-display font-bold text-2xl sm:text-3xl text-ink-900 text-center mb-2">How It Works</h2>
        <p className="text-ink-500 text-center mb-12 max-w-xl mx-auto">From registration to a completed vaccination, in five simple steps.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-6">
          {WORKFLOW.map((s, i) => (
            <div key={s.title} className="text-center">
              <div className="w-12 h-12 rounded-full bg-brand-600 text-white flex items-center justify-center mx-auto mb-3">
                <s.icon size={20} />
              </div>
              <p className="font-display font-semibold text-ink-900 mb-1">{i + 1}. {s.title}</p>
              <p className="text-sm text-ink-500">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 border-t border-surface-border">
        <div className="grid sm:grid-cols-2 gap-6">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl2 border border-surface-border bg-white shadow-soft p-6">
              <div className="w-10 h-10 rounded-lg bg-brand-50 flex items-center justify-center mb-4">
                <f.icon size={18} className="text-brand-600" />
              </div>
              <h3 className="font-display font-semibold text-ink-900 mb-1.5">{f.title}</h3>
              <p className="text-sm text-ink-500">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* User Manual & Documentation Section */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 border-t border-surface-border">
        <div className="rounded-xl2 bg-gradient-to-r from-brand-900 via-brand-800 to-brand-700 text-white p-8 sm:p-10 shadow-card flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-200 bg-white/10 border border-white/20 px-3 py-1 rounded-full mb-4">
              <BookOpen size={14} /> Official System Documentation
            </span>
            <h2 className="font-display font-bold text-2xl sm:text-3xl mb-3">
              Complete ASHA Field Worker & System Manuals
            </h2>
            <p className="text-brand-100 text-sm sm:text-base leading-relaxed mb-4">
              Comprehensive operational manuals covering React Web App navigation, Machine Learning dropout risk scoring, Universal Immunization Programme (UIP) schedule tracking, and the Abha AI RAG health assistant.
            </p>
            <div className="flex flex-wrap gap-4 text-xs text-brand-200">
              <span className="flex items-center gap-1.5"><FileText size={14} /> Frontend App Guide</span>
              <span className="flex items-center gap-1.5"><Bot size={14} /> Abha AI Chatbot Manual</span>
              <span className="flex items-center gap-1.5"><PhoneCall size={14} /> Twilio Alert Protocols</span>
            </div>
          </div>
          <button
            onClick={() => navigate("/app/manual")}
            className="bg-white text-brand-900 hover:bg-brand-50 font-bold px-6 py-3.5 rounded-xl transition-all shadow-soft flex items-center gap-2 flex-shrink-0 cursor-pointer text-sm"
          >
            Explore User Manual <ArrowRight size={16} />
          </button>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-20">
        <div className="rounded-xl2 bg-brand-600 text-white px-8 py-12 text-center">
          <h2 className="font-display font-bold text-2xl sm:text-3xl mb-3">Ready to protect every child on your list?</h2>
          <p className="text-brand-50 mb-6 max-w-md mx-auto">Log in with your ASHA credentials and see today's priorities in seconds.</p>
          <button
            onClick={() => navigate("/login")}
            className="bg-white text-brand-700 font-semibold px-6 py-3 rounded-lg hover:bg-brand-50 transition-colors"
          >
            Get Started
          </button>
        </div>
      </section>
    </div>
  );
}
