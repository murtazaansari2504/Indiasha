import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  ChevronDown, ChevronUp, Phone, MapPin, GraduationCap,
  HeartPulse, Building2, Ruler, CheckCircle2, AlertTriangle,
} from "lucide-react";
import { childrenApi } from "../../api";
import RiskBadge from "../../components/RiskBadge";
import RiskRing from "../../components/RiskRing";
import VaccinationTimeline from "../../components/VaccinationTimeline";
import LoadingState from "../../components/LoadingState";
import Modal from "../../components/Modal";
import { useToast } from "../../context/ToastContext";

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <Icon size={15} className="text-ink-300 flex-shrink-0" />
      <span className="text-sm text-ink-500 w-40 flex-shrink-0">{label}</span>
      <span className="text-sm font-medium text-ink-900">{value}</span>
    </div>
  );
}

function SummaryTile({ label, value, tone }) {
  const toneCls = {
    default: "text-ink-900",
    brand: "text-brand-600",
    high: "text-risk-high",
    medium: "text-risk-medium",
  };
  return (
    <div className="rounded-xl border border-surface-border p-3 text-center">
      <p className={`font-display font-bold text-xl ${toneCls[tone] || toneCls.default}`}>{value}</p>
      <p className="text-xs text-ink-500 mt-0.5">{label}</p>
    </div>
  );
}

export default function ChildDetails() {
  const { childId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showInfo, setShowInfo] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [vaccForm, setVaccForm] = useState({ vaccine: "", dose: "", vaccination_date: "", notes: "" });
  const [submitting, setSubmitting] = useState(false);
  const { notify } = useToast();

  const load = () => {
    setLoading(true);
    childrenApi.get(childId).then(setData).finally(() => setLoading(false));
  };

  useEffect(load, [childId]);

  if (loading) return <LoadingState label="Loading child profile..." />;
  if (!data) return null;

  const { child, timeline, prediction } = data;
  const completed = (child.previous_doses || 0) - (child.previous_missed_doses || 0) - (child.previous_late_doses || 0);
  const childIdDisplay = child.child_id || child._id || child.id || childId;
  const childNameDisplay = child.name || child.child_name || "Child";
  const parentNameDisplay = child.parent_name || "Parent";
  const phoneDisplay = child.phone || child.parent_phone || "N/A";
  const dueDisplay = child.next_vaccine_due_month || child.due_date || "Month 6";

  const submitVaccination = async () => {
    setSubmitting(true);
    try {
      await childrenApi.completeVaccination(childId, vaccForm);
      notify(`Vaccination recorded for ${childNameDisplay}.`);
      setModalOpen(false);
      setVaccForm({ vaccine: "", dose: "", vaccination_date: "", notes: "" });
      load();
    } catch {
      notify("Could not save vaccination. Try again.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const nextVaccine = timeline.find((t) => t.status === "next_due");

  return (
    <div className="flex flex-col gap-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
        <div>
          <h1 className="font-display font-bold text-2xl text-ink-900">{childNameDisplay}</h1>
          <p className="text-ink-500 text-sm mt-1">
            {childIdDisplay} · {child.age || 6} months · {child.sex || "Male"} · {child.district || "Delhi Central"}
          </p>
        </div>
        {prediction && (
          <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-4 flex items-center gap-4">
            <RiskRing probability={prediction.dropout_probability} level={prediction.risk_level} size={56} strokeWidth={5} />
            <div>
              <RiskBadge level={prediction.risk_level} />
              <p className="text-xs text-ink-500 mt-1">Dropout probability</p>
            </div>
          </div>
        )}
      </div>

      {/* Key risk factors */}
      {prediction?.top_factors && (
        <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
          <h2 className="font-display font-semibold text-ink-900 mb-1">Key Risk Factors</h2>
          <p className="text-xs text-ink-500 mb-4">
            Model-derived signals that influenced this score — not causal medical conclusions.
          </p>
          <div className="flex flex-wrap gap-2">
            {prediction.top_factors.map((f) => (
              <span key={f.factor} className="text-xs font-medium text-ink-700 bg-surface border border-surface-border rounded-full px-3 py-1.5">
                {f.factor}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Vaccination summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <SummaryTile label="Completed" value={Math.max(completed, 0)} tone="brand" />
        <SummaryTile label="Late" value={child.previous_late_doses || 0} tone="medium" />
        <SummaryTile label="Missed" value={child.previous_missed_doses || 0} tone="high" />
        <SummaryTile label="Remaining" value={child.vaccines_remaining || 0} />
      </div>

      {/* Timeline */}
      <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
        <h2 className="font-display font-semibold text-ink-900 mb-1">Vaccination Timeline</h2>
        {nextVaccine && (
          <p className="text-sm text-risk-medium bg-risk-mediumBg inline-block px-3 py-1 rounded-full mb-4 mt-1">
            Next: {nextVaccine.vaccine} · due {dueDisplay}
          </p>
        )}
        <VaccinationTimeline timeline={timeline} />
      </div>

      {/* Info sections */}
      <div className="rounded-xl2 border border-surface-border bg-white shadow-soft">
        <button
          onClick={() => setShowInfo(!showInfo)}
          className="w-full flex items-center justify-between p-5 sm:p-6"
        >
          <h2 className="font-display font-semibold text-ink-900">Parent, Location & Health Details</h2>
          {showInfo ? <ChevronUp size={18} className="text-ink-500" /> : <ChevronDown size={18} className="text-ink-500" />}
        </button>
        {showInfo && (
          <div className="px-5 sm:px-6 pb-6 grid sm:grid-cols-2 gap-x-8">
            <InfoRow icon={Phone} label="Parent / Guardian" value={`${parentNameDisplay} · ${phoneDisplay}`} />
            <InfoRow icon={MapPin} label="Location" value={`${child.district}, ${child.state} (${child.area_type})`} />
            <InfoRow icon={GraduationCap} label="Mother's Education" value={`${child.mother_education_years} years`} />
            <InfoRow icon={HeartPulse} label="ANC 4+ Visits" value={child.anc_4_plus} />
            <InfoRow icon={Building2} label="Birth Location" value={child.birth_location} />
            <InfoRow icon={Ruler} label="Nearest Hospital" value={`${child.nearest_hospital_distance} km`} />
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3 sticky bottom-4">
        <button
          onClick={() => setModalOpen(true)}
          className="flex-1 bg-brand-600 hover:bg-brand-700 text-white font-semibold py-3 rounded-lg flex items-center justify-center gap-2 transition-colors"
        >
          <CheckCircle2 size={17} /> Vaccination Completed
        </button>
        <button
          onClick={() => notify(`Visit marked complete for ${child.name}.`)}
          className="flex-1 border border-surface-border bg-white hover:bg-surface text-ink-700 font-semibold py-3 rounded-lg transition-colors"
        >
          Mark Visit Completed
        </button>
        <button
          onClick={() => notify(`${child.name} flagged for follow-up.`)}
          className="flex-1 border border-risk-medium/30 bg-risk-mediumBg hover:bg-risk-mediumBg/70 text-risk-medium font-semibold py-3 rounded-lg flex items-center justify-center gap-2 transition-colors"
        >
          <AlertTriangle size={17} /> Follow-up Required
        </button>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Confirm Vaccination"
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="text-sm font-medium text-ink-500 px-4 py-2">Cancel</button>
            <button
              onClick={submitVaccination}
              disabled={submitting || !vaccForm.vaccine || !vaccForm.dose || !vaccForm.vaccination_date}
              className="text-sm font-semibold bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-5 py-2 rounded-lg transition-colors"
            >
              {submitting ? "Saving..." : "Confirm Vaccination"}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-sm font-medium text-ink-700 mb-1.5 block">Vaccine</label>
            <input
              className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              placeholder={nextVaccine?.vaccine || "e.g. DPT Booster-1"}
              value={vaccForm.vaccine}
              onChange={(e) => setVaccForm((f) => ({ ...f, vaccine: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-sm font-medium text-ink-700 mb-1.5 block">Dose</label>
            <input
              className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              placeholder="e.g. Dose 4"
              value={vaccForm.dose}
              onChange={(e) => setVaccForm((f) => ({ ...f, dose: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-sm font-medium text-ink-700 mb-1.5 block">Vaccination Date</label>
            <input
              type="date"
              className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              value={vaccForm.vaccination_date}
              onChange={(e) => setVaccForm((f) => ({ ...f, vaccination_date: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-sm font-medium text-ink-700 mb-1.5 block">Notes (optional)</label>
            <textarea
              rows={2}
              className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              value={vaccForm.notes}
              onChange={(e) => setVaccForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
