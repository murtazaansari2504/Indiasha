import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen, FileText, Brain, ListOrdered, Users, ClipboardList,
  Syringe, BarChart3, Bot, ShieldAlert, PhoneCall, Download,
  CheckCircle2, Search, ArrowRight, Sparkles, HelpCircle,
} from "lucide-react";

const SECTIONS = [
  { id: "overview", label: "1. App Overview & Access", icon: BookOpen },
  { id: "dashboard", label: "2. Dashboard & Analytics", icon: BarChart3 },
  { id: "registration", label: "3. Child Registration & ML Risk", icon: Brain },
  { id: "priority", label: "4. Priority Queue & Tasks", icon: ListOrdered },
  { id: "children", label: "5. Children Directory & Profiles", icon: Users },
  { id: "vaccines", label: "6. Vaccine Inventory & Expiry", icon: Syringe },
  { id: "chatbot", label: "7. Abha AI RAG Chatbot", icon: Bot },
  { id: "alerts", label: "8. Alerting Services (Workers & Parents)", icon: PhoneCall },
  { id: "checklist", label: "9. Field Worker Checklist", icon: ClipboardCheckIcon },
];

function ClipboardCheckIcon(props) {
  return <ClipboardList {...props} />;
}

export default function UserManual() {
  const [activeTab, setActiveTab] = useState("overview");
  const [searchTerm, setSearchTerm] = useState("");
  const navigate = useNavigate();

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto w-full pb-12">
      {/* Header Banner */}
      <div className="rounded-xl2 bg-gradient-to-r from-brand-900 via-brand-800 to-brand-700 text-white p-6 sm:p-8 shadow-card relative overflow-hidden">
        <div className="absolute right-0 top-0 opacity-10 translate-x-1/4 -translate-y-1/4 pointer-events-none">
          <BookOpen size={280} />
        </div>
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1 rounded-full text-xs font-semibold tracking-wide text-brand-100 mb-3 border border-white/20">
            <Sparkles size={14} className="text-brand-200" />
            Official System Guide & Manual
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-4xl leading-tight">
            ImmuniTrack (INDIAsha) User Manual
          </h1>
          <p className="text-brand-100 text-sm sm:text-base mt-2 leading-relaxed">
            Comprehensive operational and technical documentation for ASHA workers, ANMs, healthcare providers, and district administrators.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => navigate("/app/dashboard")}
              className="bg-white text-brand-900 hover:bg-brand-50 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors flex items-center gap-2 shadow-soft"
            >
              Go to Dashboard <ArrowRight size={15} />
            </button>
            <button
              onClick={() => navigate("/app/chatbot")}
              className="bg-brand-600/60 hover:bg-brand-600 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-lg border border-white/20 transition-colors flex items-center gap-2"
            >
              <Bot size={15} /> Ask Abha AI
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid Layout */}
      <div className="grid lg:grid-cols-4 gap-6">
        {/* Navigation Sidebar */}
        <div className="lg:col-span-1 flex flex-col gap-2 bg-white rounded-xl2 border border-surface-border p-3 shadow-soft h-fit sticky top-6">
          <div className="text-xs font-bold text-ink-400 uppercase tracking-wider px-3 py-2">
            Manual Index
          </div>
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeTab === sec.id;
            return (
              <button
                key={sec.id}
                onClick={() => setActiveTab(sec.id)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-all text-left cursor-pointer ${
                  isActive
                    ? "bg-brand-600 text-white shadow-soft font-semibold"
                    : "text-ink-700 hover:bg-surface"
                }`}
              >
                <Icon size={16} className={isActive ? "text-white" : "text-brand-600"} />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Area */}
        <div className="lg:col-span-3 flex flex-col gap-6">
          {/* Section 1: Overview */}
          {activeTab === "overview" && (
            <div className="bg-white rounded-xl2 border border-surface-border p-6 shadow-soft flex flex-col gap-5">
              <div className="flex items-center gap-3 pb-4 border-b border-surface-border">
                <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
                  <BookOpen size={20} />
                </div>
                <div>
                  <h2 className="font-display font-bold text-xl text-ink-900">1. App Overview & System Access</h2>
                  <p className="text-xs text-ink-500">Platform architecture, target audience, and system login steps.</p>
                </div>
              </div>

              <p className="text-sm text-ink-700 leading-relaxed">
                <strong>ImmuniTrack (INDIAsha)</strong> is an AI-powered child health and Universal Immunization Programme (UIP) tracking web application. Designed specifically for front-line ASHA workers, Auxiliary Nurse Midwives (ANMs), and district health supervisors, it detects potential immunization dropouts before they occur and directs field visits toward the highest-risk families.
              </p>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-surface-border p-4 bg-surface/50">
                  <h3 className="font-semibold text-sm text-ink-900 mb-2">Target Audience</h3>
                  <ul className="text-xs text-ink-600 space-y-1.5 list-disc list-inside">
                    <li>ASHA Workers & Community Health Volunteers</li>
                    <li>Auxiliary Nurse Midwives (ANMs)</li>
                    <li>Primary Health Centre (PHC) Medical Officers</li>
                    <li>District Health Administrators</li>
                  </ul>
                </div>
                <div className="rounded-xl border border-surface-border p-4 bg-surface/50">
                  <h3 className="font-semibold text-sm text-ink-900 mb-2">Technical Stack</h3>
                  <ul className="text-xs text-ink-600 space-y-1.5 list-disc list-inside">
                    <li>Frontend: React 18, Vite, Tailwind CSS</li>
                    <li>Backend: Python FastAPI, Motor Async MongoDB</li>
                    <li>Machine Learning: Random Forest & Scikit-Learn</li>
                    <li>RAG AI Engine: LangGraph, ChromaDB, Groq LLM</li>
                  </ul>
                </div>
              </div>

              <div className="bg-brand-50 border border-brand-200 rounded-xl p-4 text-xs text-brand-900">
                <h4 className="font-bold text-sm mb-1 text-brand-800">System Access Steps:</h4>
                <ol className="list-decimal list-inside space-y-1">
                  <li>Open your desktop or mobile browser (Chrome, Safari, Firefox, Edge).</li>
                  <li>Navigate to <code>http://localhost:5173</code> (or deployed domain).</li>
                  <li>Log in with your ASHA credentials or click <strong>Get Started</strong> on the landing page.</li>
                </ol>
              </div>
            </div>
          )}

          {/* Section 2: Dashboard */}
          {activeTab === "dashboard" && (
            <div className="bg-white rounded-xl2 border border-surface-border p-6 shadow-soft flex flex-col gap-5">
              <div className="flex items-center gap-3 pb-4 border-b border-surface-border">
                <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
                  <BarChart3 size={20} />
                </div>
                <div>
                  <h2 className="font-display font-bold text-xl text-ink-900">2. Dashboard & Real-Time Analytics</h2>
                  <p className="text-xs text-ink-500">Central hub for district health statistics and vaccine metrics.</p>
                </div>
              </div>

              <p className="text-sm text-ink-700 leading-relaxed">
                The <strong>Dashboard</strong> (<code>/app/dashboard</code>) aggregates all active health records into live stat counters and interactive charts:
              </p>

              <div className="space-y-3 text-sm text-ink-700">
                <div className="p-3 border border-surface-border rounded-lg bg-surface">
                  <span className="font-semibold text-ink-900">Total Registered Children:</span> Shows the active count of child health cards under your jurisdiction.
                </div>
                <div className="p-3 border border-surface-border rounded-lg bg-surface">
                  <span className="font-semibold text-ink-900">Vaccinated Children:</span> Displays the count and percentage of fully vaccinated children who have completed all UIP schedule doses.
                </div>
                <div className="p-3 border border-surface-border rounded-lg bg-surface">
                  <span className="font-semibold text-ink-900">Children Left for Vaccination:</span> Highlighting children who need one or more upcoming vaccine doses.
                </div>
                <div className="p-3 border border-surface-border rounded-lg bg-surface">
                  <span className="font-semibold text-ink-900">Vaccine Stock & Expiry Timelines:</span> Monitors batch quantities, consumed doses, and expiration alerts across 7-day and 30-day windows.
                </div>
                <div className="p-3 border border-surface-border rounded-lg bg-surface">
                  <span className="font-semibold text-ink-900">Recharts Risk Distribution:</span> Visual Breakdown of High (Red), Medium (Yellow), and Low (Green) risk cases.
                </div>
              </div>
            </div>
          )}

          {/* Section 3: Child Registration & ML */}
          {activeTab === "registration" && (
            <div className="bg-white rounded-xl2 border border-surface-border p-6 shadow-soft flex flex-col gap-5">
              <div className="flex items-center gap-3 pb-4 border-b border-surface-border">
                <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
                  <Brain size={20} />
                </div>
                <div>
                  <h2 className="font-display font-bold text-xl text-ink-900">3. Child Registration & ML Risk Scoring</h2>
                  <p className="text-xs text-ink-500">Registering new children and evaluating machine learning dropout risk.</p>
                </div>
              </div>

              <p className="text-sm text-ink-700 leading-relaxed">
                When registering a new child (<code>/app/children/new</code>), enter maternal, demographic, and immunization history details. The machine learning model calculates the dropout probability instantly.
              </p>

              <div className="overflow-x-auto border border-surface-border rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-brand-900 text-white font-semibold">
                    <tr>
                      <th className="p-3">Field</th>
                      <th className="p-3">Input Type</th>
                      <th className="p-3">ML Model Dropout Penalty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border text-ink-700">
                    <tr className="hover:bg-surface/50"><td className="p-3 font-medium">Child Full Name</td><td className="p-3">Text Input</td><td className="p-3">Child Identification</td></tr>
                    <tr className="hover:bg-surface/50"><td className="p-3 font-medium">Age (months)</td><td className="p-3">Number Input (0-60)</td><td className="p-3">Determines schedule milestone</td></tr>
                    <tr className="hover:bg-surface/50"><td className="p-3 font-medium">Missed Doses</td><td className="p-3">Number Count</td><td className="p-3 text-red-600 font-semibold">High Penalty (+0.45 max) if &gt; 0</td></tr>
                    <tr className="hover:bg-surface/50"><td className="p-3 font-medium">Late Doses</td><td className="p-3">Number Count</td><td className="p-3 text-amber-600 font-semibold">Moderate Penalty (+0.24 max) if &gt; 0</td></tr>
                    <tr className="hover:bg-surface/50"><td className="p-3 font-medium">Hospital Distance</td><td className="p-3">Kilometers</td><td className="p-3 text-amber-600 font-semibold">Adds penalty if &gt; 7 km (+0.15)</td></tr>
                    <tr className="hover:bg-surface/50"><td className="p-3 font-medium">ANC 4+ Visits</td><td className="p-3">Segmented (Yes / No)</td><td className="p-3 text-amber-600 font-semibold">Adds penalty if No (+0.10)</td></tr>
                    <tr className="hover:bg-surface/50"><td className="p-3 font-medium">Birth Location</td><td className="p-3">Segmented (Hospital / Home)</td><td className="p-3 text-amber-600 font-semibold">Home delivery adds +0.10 penalty</td></tr>
                    <tr className="hover:bg-surface/50"><td className="p-3 font-medium">Mother's Education</td><td className="p-3">Years of Education</td><td className="p-3 text-amber-600 font-semibold">&lt; 8 years adds +0.08 penalty</td></tr>
                  </tbody>
                </table>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 pt-2">
                <div className="border border-red-200 bg-red-50 rounded-xl p-3 text-center">
                  <span className="font-bold text-red-700 text-sm block">High Risk (&gt; 0.70)</span>
                  <p className="text-xs text-red-600 mt-1">Requires immediate home visit before due date.</p>
                </div>
                <div className="border border-amber-200 bg-amber-50 rounded-xl p-3 text-center">
                  <span className="font-bold text-amber-700 text-sm block">Medium Risk (0.35 - 0.70)</span>
                  <p className="text-xs text-amber-600 mt-1">Schedule phone reminder and follow-up.</p>
                </div>
                <div className="border border-emerald-200 bg-emerald-50 rounded-xl p-3 text-center">
                  <span className="font-bold text-emerald-700 text-sm block">Low Risk (&lt; 0.35)</span>
                  <p className="text-xs text-emerald-600 mt-1">Standard routine tracking.</p>
                </div>
              </div>
            </div>
          )}

          {/* Section 4: Priority & Tasks */}
          {activeTab === "priority" && (
            <div className="bg-white rounded-xl2 border border-surface-border p-6 shadow-soft flex flex-col gap-5">
              <div className="flex items-center gap-3 pb-4 border-b border-surface-border">
                <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
                  <ListOrdered size={20} />
                </div>
                <div>
                  <h2 className="font-display font-bold text-xl text-ink-900">4. Priority Queue & Field Tasks</h2>
                  <p className="text-xs text-ink-500">Ranking children by urgency and managing field follow-up visits.</p>
                </div>
              </div>

              <p className="text-sm text-ink-700 leading-relaxed">
                The <strong>Priority List</strong> (<code>/app/priority</code>) dynamically orders all registered children by risk level and dropout probability, giving ASHA workers an actionable daily itinerary.
              </p>

              <div className="bg-surface rounded-xl p-4 border border-surface-border flex flex-col gap-3">
                <h3 className="font-semibold text-sm text-ink-900">Field Tasks Management (<code>/app/tasks</code>)</h3>
                <ul className="text-xs text-ink-700 space-y-2 list-disc list-inside">
                  <li><strong>Automated Task Generation:</strong> Automatically generates follow-up tasks when a child is classified as High or Medium risk.</li>
                  <li><strong>Status Workflow:</strong> Advance tasks from <code>Pending</code> to <code>In Progress</code> to <code>Completed</code>.</li>
                  <li><strong>Export Tasks CSV:</strong> Click <strong>Export CSV</strong> to download a clean spreadsheet of tasks for weekly PHC reports.</li>
                </ul>
              </div>
            </div>
          )}

          {/* Section 5: Children & Profiles */}
          {activeTab === "children" && (
            <div className="bg-white rounded-xl2 border border-surface-border p-6 shadow-soft flex flex-col gap-5">
              <div className="flex items-center gap-3 pb-4 border-b border-surface-border">
                <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
                  <Users size={20} />
                </div>
                <div>
                  <h2 className="font-display font-bold text-xl text-ink-900">5. Children Directory, Imports & Profiles</h2>
                  <p className="text-xs text-ink-500">Searching records, importing Excel/CSV files, and recording vaccinations.</p>
                </div>
              </div>

              <p className="text-sm text-ink-700 leading-relaxed">
                In the <strong>Children Directory</strong> (<code>/app/children</code>), search for any child by name, ID, or parent name. Filter by Risk Level or Area Type (Urban / Rural).
              </p>

              <div className="grid sm:grid-cols-2 gap-4 text-xs text-ink-700">
                <div className="p-4 border border-surface-border rounded-xl bg-surface">
                  <h4 className="font-bold text-sm text-ink-900 mb-2 flex items-center gap-1.5">
                    <FileText size={16} className="text-brand-600" /> File Import (Excel / CSV / SVG / JSON)
                  </h4>
                  <p className="leading-relaxed">
                    Click <strong>Import File / SVG</strong> to bulk import child health records directly into MongoDB. Supports <code>.xlsx</code>, <code>.xls</code>, <code>.csv</code>, <code>.json</code>, and <code>.svg</code> formats.
                  </p>
                </div>
                <div className="p-4 border border-surface-border rounded-xl bg-surface">
                  <h4 className="font-bold text-sm text-ink-900 mb-2 flex items-center gap-1.5">
                    <CheckCircle2 size={16} className="text-brand-600" /> Vaccination Timeline Modal
                  </h4>
                  <p className="leading-relaxed">
                    Clicking a child opens their profile page with the Universal Immunization Schedule. Click <strong>Vaccination Completed</strong> to record dose details, date, and field notes.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Section 6: Vaccine Inventory */}
          {activeTab === "vaccines" && (
            <div className="bg-white rounded-xl2 border border-surface-border p-6 shadow-soft flex flex-col gap-5">
              <div className="flex items-center gap-3 pb-4 border-b border-surface-border">
                <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
                  <Syringe size={20} />
                </div>
                <div>
                  <h2 className="font-display font-bold text-xl text-ink-900">6. Vaccine Inventory & Expiry Tracker</h2>
                  <p className="text-xs text-ink-500">Tracking vaccine vials, batches, and expiration dates.</p>
                </div>
              </div>

              <p className="text-sm text-ink-700 leading-relaxed">
                The <strong>Vaccine Data</strong> page (<code>/app/vaccines</code>) allows healthcare staff to log received batches (BCG, OPV, Pentavalent, Rotavirus, PCV, IPV, Measles/MR, DPT) and monitor stock levels against upcoming expiration dates.
              </p>

              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 border border-red-200 bg-red-50 text-red-800 rounded-xl">
                  <strong>Expired Stock:</strong> Highlighted in red. Automatically deducted from available stock counters.
                </div>
                <div className="p-3 border border-amber-200 bg-amber-50 text-amber-800 rounded-xl">
                  <strong>Expiring in 7 Days:</strong> Prompting immediate utilization in upcoming immunization sessions.
                </div>
                <div className="p-3 border border-blue-200 bg-blue-50 text-blue-800 rounded-xl">
                  <strong>Expiring in 30 Days:</strong> Flagged for stock rotation across primary health centers.
                </div>
              </div>
            </div>
          )}

          {/* Section 7: Abha AI Chatbot */}
          {activeTab === "chatbot" && (
            <div className="bg-white rounded-xl2 border border-surface-border p-6 shadow-soft flex flex-col gap-5">
              <div className="flex items-center gap-3 pb-4 border-b border-surface-border">
                <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
                  <Bot size={20} />
                </div>
                <div>
                  <h2 className="font-display font-bold text-xl text-ink-900">7. Abha AI RAG Chatbot Guide</h2>
                  <p className="text-xs text-ink-500">Retrieval-Augmented Generation assistant for child and parent health.</p>
                </div>
              </div>

              <p className="text-sm text-ink-700 leading-relaxed">
                <strong>Abha AI</strong> is an intelligent assistant built using <strong>LangGraph</strong>, <strong>ChromaDB</strong> vector database, and <strong>Groq LLM</strong>. It provides fact-checked answers on Universal Immunization Programme (UIP) guidelines with exact source citations (e.g. <code>[S1, S2]</code>).
              </p>

              <div className="bg-brand-50 border border-brand-200 rounded-xl p-4 flex flex-col gap-3 text-xs text-brand-900">
                <h4 className="font-bold text-sm text-brand-800 flex items-center gap-2">
                  <ShieldAlert size={16} className="text-red-600" /> Emergency Protocols & Safety Guardrails
                </h4>
                <ul className="space-y-1.5 list-disc list-inside">
                  <li><strong>Emergency Red-Flag Trigger:</strong> If a user query mentions critical emergency symptoms (breathing difficulty, blue lips, unresponsiveness, severe newborn fever), the chatbot bypasses standard search and immediately instructs the caller to dial <strong>112</strong> or <strong>108</strong>.</li>
                  <li><strong>Similarity Distance Threshold (0.75):</strong> Prevents hallucinations by displaying a safe disclaimer if guidelines do not contain the answer.</li>
                  <li><strong>Prescription Prohibition:</strong> Rejects drug dosage and prescription requests, advising doctor consultation.</li>
                </ul>
              </div>

              <div className="border border-surface-border rounded-xl p-4 bg-surface/50 text-xs">
                <h4 className="font-bold text-sm text-ink-900 mb-2">Interfaces:</h4>
                <ul className="space-y-1 text-ink-700 list-disc list-inside">
                  <li><strong>Floating Web Widget (ChatbotWidget):</strong> Available on all pages in the bottom-right corner.</li>
                  <li><strong>Dedicated Page (<code>/app/chatbot</code>):</strong> Fullscreen chat interface for detailed health queries.</li>
                  <li><strong>CLI Terminal Mode:</strong> Run <code>python main.py</code> inside <code>Child-Health-Chatbot</code> directory for terminal testing.</li>
                </ul>
              </div>
            </div>
          )}

          {/* Section 8: Alerting Services for Workers & Parents */}
          {activeTab === "alerts" && (
            <div className="bg-white rounded-xl2 border border-surface-border p-6 shadow-soft flex flex-col gap-5">
              <div className="flex items-center gap-3 pb-4 border-b border-surface-border">
                <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
                  <PhoneCall size={20} />
                </div>
                <div>
                  <h2 className="font-display font-bold text-xl text-ink-900">8. Alerting Services for Workers & Parents</h2>
                  <p className="text-xs text-ink-500">Automated worker notifications, parent reminders, and voice call dispatch.</p>
                </div>
              </div>

              <p className="text-sm text-ink-700 leading-relaxed">
                ImmuniTrack includes an automated alert scheduler (<code>alert_service.py</code>) integrated with <strong>Twilio SMS & Programmable Voice</strong> to send automated alerts and reminders to both healthcare workers and parents.
              </p>

              <div className="space-y-3 text-xs text-ink-700">
                <div className="p-3 border border-surface-border rounded-lg bg-surface">
                  <strong>6-Hour Automated Scanner:</strong> Scans database every 6 hours for children due within 2 days.
                </div>
                <div className="p-3 border border-surface-border rounded-lg bg-surface">
                  <strong>Twilio Voice & SMS Dispatch:</strong> Initiates IVR calls in regional language reminding parents of vaccine appointments and dispatches SMS alerts to workers and parents.
                </div>
                <div className="p-3 border border-surface-border rounded-lg bg-surface">
                  <strong>Manual Trigger Endpoint:</strong> Trigger immediate alert dispatch via <code>POST /api/alerts/trigger-now</code>.
                </div>
              </div>
            </div>
          )}

          {/* Section 9: Field Worker Checklist */}
          {activeTab === "checklist" && (
            <div className="bg-white rounded-xl2 border border-surface-border p-6 shadow-soft flex flex-col gap-5">
              <div className="flex items-center gap-3 pb-4 border-b border-surface-border">
                <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
                  <ClipboardList size={20} />
                </div>
                <div>
                  <h2 className="font-display font-bold text-xl text-ink-900">9. ASHA Worker Field Checklist & Best Practices</h2>
                  <p className="text-xs text-ink-500">Daily routine guidelines for home visits and field health operations.</p>
                </div>
              </div>

              <div className="space-y-3 text-xs sm:text-sm text-ink-800">
                <div className="flex items-start gap-3 p-3.5 border border-brand-200 bg-brand-50/60 rounded-xl">
                  <CheckCircle2 size={18} className="text-brand-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong>Morning Priority Review:</strong> Start every field day by checking the <code>Priority List</code> to identify High-Risk children due for visits.
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 border border-brand-200 bg-brand-50/60 rounded-xl">
                  <CheckCircle2 size={18} className="text-brand-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong>Home Visit Counseling:</strong> Address parent concerns using Abha AI chatbot for verified side-effect and catch-up dose advice.
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 border border-brand-200 bg-brand-50/60 rounded-xl">
                  <CheckCircle2 size={18} className="text-brand-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong>Record Completed Vaccination:</strong> Mark doses as complete immediately after vaccination session.
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 border border-brand-200 bg-brand-50/60 rounded-xl">
                  <CheckCircle2 size={18} className="text-brand-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong>Weekly CSV Export:</strong> Export task CSV log for monthly PHC review meetings with ANMs and Medical Officers.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
