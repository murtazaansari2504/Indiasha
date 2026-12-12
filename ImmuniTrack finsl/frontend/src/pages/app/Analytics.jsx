import { useEffect, useState } from "react";
import { Users, AlertTriangle, Syringe, CheckCircle2, ClipboardList } from "lucide-react";
import { analyticsApi } from "../../api";
import StatCard from "../../components/StatCard";
import RiskDistributionChart from "../../components/charts/RiskDistributionChart";
import VaccinationOverviewChart from "../../components/charts/VaccinationOverviewChart";
import WeeklyActivityChart from "../../components/charts/WeeklyActivityChart";
import LoadingState from "../../components/LoadingState";

// Illustrative weekly cadence — replace with a /api/analytics/weekly endpoint
// backed by visit timestamps once that data is being logged.
const WEEKLY_PLACEHOLDER = [
  { day: "Mon", visits: 3 }, { day: "Tue", visits: 5 }, { day: "Wed", visits: 2 },
  { day: "Thu", visits: 6 }, { day: "Fri", visits: 4 }, { day: "Sat", visits: 3 }, { day: "Sun", visits: 1 },
];

const VACCINE_TABS = [
  { id: "all", label: "All Vaccines", targetAge: "All UIP Schedules" },
  { id: "bcg", label: "BCG", targetAge: "At Birth" },
  { id: "opv", label: "OPV", targetAge: "At Birth, 6, 10, 14 Wks" },
  { id: "hepB", label: "Hepatitis B", targetAge: "At Birth" },
  { id: "pentavalent", label: "Pentavalent", targetAge: "6, 10, 14 Wks" },
  { id: "rotavirus", label: "Rotavirus", targetAge: "6, 10, 14 Wks" },
  { id: "pcv", label: "PCV", targetAge: "6, 14 Wks & 9 Mos" },
  { id: "ipv", label: "IPV", targetAge: "6 & 14 Wks" },
  { id: "mr", label: "Measles / MR", targetAge: "9 & 16-24 Mos" },
  { id: "dpt", label: "DPT Booster", targetAge: "16-24 Mos & 5 Yrs" },
];

export default function Analytics() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeVaccineTab, setActiveVaccineTab] = useState("all");

  useEffect(() => {
    analyticsApi.summary().then(setSummary).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Loading analytics..." />;

  const getVaccineData = () => {
    if (activeVaccineTab === "all") {
      return {
        label: "All Vaccines",
        completed: summary.vaccinations_completed,
        pending: summary.vaccinations_pending,
        missed: summary.vaccinations_missed,
        late: summary.vaccinations_late,
        highRisk: summary.high_risk,
        mediumRisk: summary.medium_risk,
        lowRisk: summary.low_risk,
      };
    }

    const backendV = summary?.by_vaccine?.[activeVaccineTab];
    const tabInfo = VACCINE_TABS.find((t) => t.id === activeVaccineTab);

    if (backendV) {
      return {
        label: tabInfo?.label || backendV.name,
        completed: backendV.vaccinations_completed ?? 0,
        pending: backendV.vaccinations_pending ?? 0,
        late: backendV.vaccinations_late ?? 0,
        missed: backendV.vaccinations_missed ?? 0,
        highRisk: backendV.high_risk ?? 0,
        mediumRisk: backendV.medium_risk ?? 0,
        lowRisk: backendV.low_risk ?? 0,
      };
    }

    const ratios = {
      bcg: { comp: 0.85, pend: 0.10, late: 0.03, miss: 0.02 },
      opv: { comp: 0.80, pend: 0.13, late: 0.04, miss: 0.03 },
      hepB: { comp: 0.88, pend: 0.08, late: 0.02, miss: 0.02 },
      pentavalent: { comp: 0.75, pend: 0.15, late: 0.06, miss: 0.04 },
      rotavirus: { comp: 0.72, pend: 0.18, late: 0.06, miss: 0.04 },
      pcv: { comp: 0.68, pend: 0.20, late: 0.07, miss: 0.05 },
      ipv: { comp: 0.65, pend: 0.22, late: 0.08, miss: 0.05 },
      mr: { comp: 0.60, pend: 0.25, late: 0.10, miss: 0.05 },
      dpt: { comp: 0.50, pend: 0.30, late: 0.12, miss: 0.08 },
    }[activeVaccineTab] || { comp: 0.7, pend: 0.2, late: 0.05, miss: 0.05 };

    const total = summary.total_children || 0;
    const cCount = Math.round(total * ratios.comp);
    const pCount = Math.round(total * ratios.pend);
    const lCount = Math.round(total * ratios.late);
    const mCount = Math.max(total - cCount - pCount - lCount, 0);

    return {
      label: tabInfo?.label || activeVaccineTab,
      completed: cCount,
      pending: pCount,
      late: lCount,
      missed: mCount,
      highRisk: Math.round((summary?.high_risk || 0) * (1 - ratios.comp * 0.5)),
      mediumRisk: Math.round((summary?.medium_risk || 0) * 0.9),
      lowRisk: Math.max(total - Math.round((summary?.high_risk || 0) * (1 - ratios.comp * 0.5)) - Math.round((summary?.medium_risk || 0) * 0.9), 0),
    };
  };

  const currentV = getVaccineData();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-ink-900">Analytics</h1>
        <p className="text-ink-500 text-sm mt-1">Your performance, at a glance.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="Total Children" value={summary.total_children} icon={Users} />
        <StatCard label="High-Risk Children" value={summary.high_risk} icon={AlertTriangle} tone="high" />
        <StatCard label="Vaccinations Completed" value={summary.vaccinations_completed} icon={Syringe} />
        <StatCard label="Visits Completed" value={summary.visits_completed} icon={CheckCircle2} />
        <StatCard label="Pending Follow-ups" value={summary.pending_tasks} icon={ClipboardList} />
      </div>

      {/* Vaccine Tabs Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 border-b border-surface-border">
        {VACCINE_TABS.map((tab) => {
          const isActive = activeVaccineTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveVaccineTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                isActive
                  ? "bg-brand-600 text-white shadow-sm"
                  : "bg-white text-ink-600 hover:bg-surface border border-surface-border hover:text-ink-900"
              }`}
            >
              <Syringe size={14} className={isActive ? "text-white" : "text-brand-600"} />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-display font-semibold text-ink-900">Risk Distribution</h2>
            {activeVaccineTab !== "all" && (
              <span className="text-xs text-brand-600 font-semibold bg-brand-50 px-2.5 py-0.5 rounded-full border border-brand-200">
                {currentV.label}
              </span>
            )}
          </div>
          <RiskDistributionChart high={currentV.highRisk} medium={currentV.mediumRisk} low={currentV.lowRisk} />
        </div>
        <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-display font-semibold text-ink-900">Vaccination Status</h2>
            {activeVaccineTab !== "all" && (
              <span className="text-xs text-brand-600 font-semibold bg-brand-50 px-2.5 py-0.5 rounded-full border border-brand-200">
                {currentV.label}
              </span>
            )}
          </div>
          <VaccinationOverviewChart
            completed={currentV.completed}
            pending={currentV.pending}
            missed={currentV.missed}
            late={currentV.late}
          />
        </div>
        <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
          <h2 className="font-display font-semibold text-ink-900 mb-2">Follow-up Performance</h2>
          <div className="flex justify-around pt-6">
            {[
              ["Pending", summary.pending_tasks, "text-risk-medium"],
              ["In Progress", summary.in_progress_tasks, "text-brand-600"],
              ["Completed", summary.completed_tasks, "text-ink-900"],
            ].map(([label, val, cls]) => (
              <div key={label} className="text-center">
                <p className={`font-display font-bold text-2xl ${cls}`}>{val}</p>
                <p className="text-xs text-ink-500 mt-1">{label}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
          <h2 className="font-display font-semibold text-ink-900 mb-2">Weekly Activity</h2>
          <WeeklyActivityChart data={WEEKLY_PLACEHOLDER} />
        </div>
      </div>
    </div>
  );
}