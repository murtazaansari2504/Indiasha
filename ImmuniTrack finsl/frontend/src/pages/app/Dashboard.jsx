import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Users,
  CheckCircle2,
  Clock3,
  Package,
  PackageCheck,
  PackageOpen,
  ArrowRight,
  CircleX,
  CalendarClock,
  CalendarDays,
  Syringe,
  BookOpen,
  FileText,
} from "lucide-react";

import StatCard from "../../components/StatCard";
import PriorityTable from "../../components/PriorityTable";
import LoadingState from "../../components/LoadingState";
import EmptyState from "../../components/EmptyState";
import RiskDistributionChart from "../../components/charts/RiskDistributionChart";
import VaccinationOverviewChart from "../../components/charts/VaccinationOverviewChart";
import { priorityApi, analyticsApi, vaccinesApi, childrenApi } from "../../api";
import { getLocalVaccineBatches } from "./VaccineEntry";
import { useAuth } from "../../context/AuthContext";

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

function normalizeVaccineKey(name = "") {
  const s = String(name).toLowerCase().replace(/[^a-z0-9]/g, "");
  if (s.includes("bcg")) return "bcg";
  if (s.includes("opv") || s.includes("polio")) return "opv";
  if (s.includes("hep") || s.includes("hepatitis")) return "hepB";
  if (s.includes("penta")) return "pentavalent";
  if (s.includes("rota")) return "rotavirus";
  if (s.includes("pcv") || s.includes("pneumo")) return "pcv";
  if (s.includes("ipv")) return "ipv";
  if (s.includes("mr") || s.includes("measles") || s.includes("rubella")) return "mr";
  if (s.includes("dpt") || s.includes("booster")) return "dpt";
  return s;
}

function calculateExpiryFromBatches(batchList = [], targetKey = "all") {
  if (!batchList || batchList.length === 0) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const next7Days = new Date(today);
  next7Days.setDate(today.getDate() + 7);

  const next30Days = new Date(today);
  next30Days.setDate(today.getDate() + 30);

  let expired = 0;
  let expiryInWeek = 0;
  let expiryInMonth = 0;
  let matchCount = 0;

  batchList.forEach((b) => {
    const bKey = normalizeVaccineKey(b.vaccine_name);
    if (targetKey !== "all" && bKey !== targetKey) {
      return;
    }
    matchCount++;
    const rec = Number(b.quantity_received) || 0;
    const used = Number(b.quantity_used) || 0;
    const rem = Math.max(rec - used, 0);

    if (!b.expiry_date) return;

    const [y, m, d] = String(b.expiry_date).split("-").map(Number);
    const expDate = new Date(y, (m || 1) - 1, d || 1);
    expDate.setHours(0, 0, 0, 0);

    if (expDate < today) {
      expired += rem > 0 ? rem : 1;
    } else if (expDate <= next7Days) {
      expiryInWeek += rem > 0 ? rem : 1;
    } else if (expDate <= next30Days) {
      expiryInMonth += rem > 0 ? rem : 1;
    }
  });

  if (targetKey !== "all" && matchCount === 0) return null;

  return { expired, expiryInWeek, expiryInMonth };
}

export default function Dashboard() {
  const { asha } = useAuth();
  const navigate = useNavigate();

  const [priority, setPriority] = useState([]);
  const [summary, setSummary] = useState(null);
  const [childrenList, setChildrenList] = useState([]);
  const [vaccineBatches, setVaccineBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeVaccineTab, setActiveVaccineTab] = useState("all");

  useEffect(() => {
    Promise.all([
      priorityApi.list("All").catch(() => []),
      analyticsApi.summary().catch(() => null),
      vaccinesApi.list().catch(() => []),
      childrenApi.list().catch(() => []),
    ])
      .then(([p, s, vList, cList]) => {
        setPriority((p || []).slice(0, 5));
        setSummary(s);
        setChildrenList(cList || []);

        const local = getLocalVaccineBatches();
        const map = new Map();
        [...(vList || []), ...local].forEach((r) => {
          const k = r.batch_number || r.vaccine_id || `${r.vaccine_name}-${r.expiry_date}`;
          if (!map.has(k)) map.set(k, r);
        });
        setVaccineBatches(Array.from(map.values()));
      })
      .finally(() => setLoading(false));
  }, []);

  // Child statistics
  const totalChildren = summary?.total_children ?? childrenList.length;

  const vaccinatedChildren =
    summary?.vaccinated_children ??
    childrenList.filter((c) => (c.vaccines_remaining || 0) === 0).length;

  const childrenLeftForVaccination =
    summary?.children_left_for_vaccination ??
    Math.max(totalChildren - vaccinatedChildren, 0);

  // Distribution stats based on tab
  const getDistributionStats = (vKey) => {
    const matchingBatches = vaccineBatches.filter(
      (b) => vKey === "all" || normalizeVaccineKey(b.vaccine_name) === vKey
    );

    if (matchingBatches.length > 0) {
      const rec = matchingBatches.reduce((sum, b) => sum + (Number(b.quantity_received) || 0), 0);
      const used = matchingBatches.reduce((sum, b) => sum + (Number(b.quantity_used) || 0), 0);
      return {
        received: rec,
        used: used,
        notUsed: Math.max(rec - used, 0),
      };
    }

    if (vKey === "all") {
      const rec = summary?.vaccines_received ?? (totalChildren * 12);
      const used = summary?.vaccines_used ?? (summary?.vaccinations_completed ?? 0);
      return {
        received: rec,
        used: used,
        notUsed: Math.max(rec - used, 0),
      };
    }

    return { received: 0, used: 0, notUsed: 0 };
  };

  // Expiry stats based on tab
  const getExpiryStats = (vKey) => {
    const batchExpiry = calculateExpiryFromBatches(vaccineBatches, vKey);
    if (batchExpiry) {
      return batchExpiry;
    }

    if (vKey === "all") {
      return {
        expired: summary?.expired_vaccines ?? 0,
        expiryInWeek: summary?.expiry_in_week ?? 0,
        expiryInMonth: summary?.expiry_in_month ?? 0,
      };
    }

    const backendV = summary?.by_vaccine?.[vKey];
    if (backendV) {
      return {
        expired: backendV.expired_vaccines ?? 0,
        expiryInWeek: backendV.expiry_in_week ?? 0,
        expiryInMonth: backendV.expiry_in_month ?? 0,
      };
    }

    return { expired: 0, expiryInWeek: 0, expiryInMonth: 0 };
  };

  // Overview stats based on tab
  const getOverviewStats = (vKey) => {
    if (vKey === "all") {
      return {
        completed: summary?.vaccinations_completed ?? 0,
        pending: summary?.vaccinations_pending ?? 0,
        late: summary?.vaccinations_late ?? 0,
        missed: summary?.vaccinations_missed ?? 0,
      };
    }

    const backendV = summary?.by_vaccine?.[vKey];
    if (backendV) {
      return {
        completed: backendV.vaccinations_completed ?? 0,
        pending: backendV.vaccinations_pending ?? 0,
        late: backendV.vaccinations_late ?? 0,
        missed: backendV.vaccinations_missed ?? 0,
      };
    }

    const targetDose = {
      bcg: 1, hepB: 1, opv: 2, pentavalent: 3, rotavirus: 3, pcv: 3, ipv: 2, mr: 2, dpt: 2
    }[vKey] || 1;

    if (childrenList.length > 0) {
      const comp = childrenList.filter((c) => (c.previous_doses || 0) >= targetDose).length;
      const pend = Math.max(childrenList.length - comp, 0);
      const late = childrenList.filter((c) => (c.previous_late_doses || 0) > 0 && (c.previous_doses || 0) < targetDose).length;
      const missed = childrenList.filter((c) => (c.previous_missed_doses || 0) > 0 && (c.previous_doses || 0) < targetDose).length;
      return { completed: comp, pending: pend, late, missed };
    }

    return { completed: 0, pending: 0, late: 0, missed: 0 };
  };

  // Risk stats based on tab
  const getRiskStats = (vKey) => {
    if (vKey === "all") {
      return {
        high: summary?.high_risk ?? 0,
        medium: summary?.medium_risk ?? 0,
        low: summary?.low_risk ?? 0,
      };
    }

    const backendV = summary?.by_vaccine?.[vKey];
    if (backendV) {
      return {
        high: backendV.high_risk ?? 0,
        medium: backendV.medium_risk ?? 0,
        low: backendV.low_risk ?? 0,
      };
    }

    if (childrenList.length > 0) {
      const high = childrenList.filter((c) => c.risk_level === "High").length;
      const med = childrenList.filter((c) => c.risk_level === "Medium").length;
      const low = childrenList.filter((c) => c.risk_level === "Low").length;
      return { high, medium: med, low };
    }

    return { high: 0, medium: 0, low: 0 };
  };

  const currentTabInfo = VACCINE_TABS.find((t) => t.id === activeVaccineTab);
  const currentDist = getDistributionStats(activeVaccineTab);
  const currentExpiry = getExpiryStats(activeVaccineTab);
  const currentOverview = getOverviewStats(activeVaccineTab);
  const currentRisk = getRiskStats(activeVaccineTab);

  if (loading) {
    return <LoadingState label="Loading your dashboard..." />;
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-ink-900">
            Good Afternoon, {asha?.name?.split(" ")[0] || "ASHA Worker"}
          </h1>

          <p className="text-ink-500 text-sm mt-1">
            {summary?.high_risk || 0} children need urgent attention today.
          </p>
        </div>

        <button
          onClick={() => navigate("/app/children/new")}
          className="bg-brand-600 hover:bg-brand-700 text-white font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2 justify-center transition-colors"
        >
          <Plus size={16} />
          Add New Child
        </button>
      </div>

      {/* User Manual & System Guide Banner */}
      <div className="rounded-xl2 bg-gradient-to-r from-brand-900 via-brand-800 to-brand-700 text-white p-5 sm:p-6 shadow-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center text-white flex-shrink-0 border border-white/20">
            <BookOpen size={20} />
          </div>
          <div>
            <h3 className="font-display font-bold text-base sm:text-lg">Need Help or System Guidance?</h3>
            <p className="text-xs sm:text-sm text-brand-100 mt-0.5">
              Access the complete User Manual for ASHA field operations, ML risk scoring, and Abha AI chatbot.
            </p>
          </div>
        </div>
        <button
          onClick={() => navigate("/app/manual")}
          className="bg-white text-brand-900 hover:bg-brand-50 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-lg flex items-center gap-2 transition-colors shadow-soft flex-shrink-0 cursor-pointer"
        >
          View User Manual <ArrowRight size={15} />
        </button>
      </div>

      {/* CHILD SECTION */}
      <div>
        <h2 className="font-display font-semibold text-lg text-ink-900 mb-3">
          Children
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Total Child"
            value={totalChildren}
            icon={Users}
          />

          <StatCard
            label="Vaccinated Child"
            value={vaccinatedChildren}
            icon={CheckCircle2}
          />

          <StatCard
            label="Left for Vaccination"
            value={childrenLeftForVaccination}
            icon={Clock3}
          />
        </div>
      </div>

      {/* VACCINE BREAKDOWN & EXPIRY SECTION WITH TABS */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-semibold text-lg text-ink-900">
              Vaccine Analytics & Expiry
            </h2>
            <p className="text-xs text-ink-500 mt-0.5">
              Select a vaccine tab to view specific expiry metrics, distribution, and risk breakdown.
            </p>
          </div>

          {activeVaccineTab !== "all" && (
            <span className="self-start sm:self-auto text-xs font-medium px-3 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200">
              Target Age: {currentTabInfo?.targetAge}
            </span>
          )}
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

        {/* VACCINE DISTRIBUTION SECTION */}
        <div>
          <h2 className="font-display font-semibold text-base text-ink-900 mb-3">
            Vaccine Distribution {activeVaccineTab !== "all" ? `(${currentTabInfo?.label})` : ""}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              label="Total Vaccine Received"
              value={currentDist.received}
              icon={Package}
            />

            <StatCard
              label="Used"
              value={currentDist.used}
              icon={PackageCheck}
            />

            <StatCard
              label="Not Used"
              value={currentDist.notUsed}
              icon={PackageOpen}
            />
          </div>
        </div>

        {/* Vaccine Expiry Header & Cards */}
        <div>
          <h3 className="font-display font-semibold text-ink-900 text-base mb-3">
            Vaccine Expiry {activeVaccineTab !== "all" ? `(${currentTabInfo?.label})` : ""}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              label="Expired"
              value={currentExpiry.expired}
              icon={CircleX}
            />

            <StatCard
              label="Expiry in a Week"
              value={currentExpiry.expiryInWeek}
              icon={CalendarClock}
            />

            <StatCard
              label="Expiry in a Month"
              value={currentExpiry.expiryInMonth}
              icon={CalendarDays}
            />
          </div>
        </div>

        {/* Vaccine Charts */}
        <div className="grid lg:grid-cols-2 gap-6 mt-1">
          <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display font-semibold text-ink-900">
                Vaccination Overview
              </h2>
              {activeVaccineTab !== "all" && (
                <span className="text-xs text-brand-600 font-semibold bg-brand-50 px-2.5 py-0.5 rounded-full border border-brand-200">
                  {currentTabInfo?.label}
                </span>
              )}
            </div>

            <VaccinationOverviewChart
              completed={currentOverview.completed}
              pending={currentOverview.pending}
              missed={currentOverview.missed}
              late={currentOverview.late}
            />
          </div>

          <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display font-semibold text-ink-900">
                Risk Distribution
              </h2>
              {activeVaccineTab !== "all" && (
                <span className="text-xs text-brand-600 font-semibold bg-brand-50 px-2.5 py-0.5 rounded-full border border-brand-200">
                  {currentTabInfo?.label}
                </span>
              )}
            </div>

            <RiskDistributionChart
              high={currentRisk.high}
              medium={currentRisk.medium}
              low={currentRisk.low}
            />
          </div>
        </div>
      </div>

      {/* Today's Priority */}
      <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-semibold text-lg text-ink-900">
            Today's Priority
          </h2>

          <button
            onClick={() => navigate("/app/priority")}
            className="text-sm font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1"
          >
            View Priority List
            <ArrowRight size={14} />
          </button>
        </div>

        {priority.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No children yet"
            description="Register your first child to start seeing risk-based priorities."
            action={
              <button
                onClick={() => navigate("/app/children/new")}
                className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2 rounded-lg"
              >
                Add New Child
              </button>
            }
          />
        ) : (
          <PriorityTable rows={priority} />
        )}
      </div>
    </div>
  );
}
