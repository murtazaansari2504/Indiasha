import { useState, useEffect } from "react";
import {
  Syringe,
  PackagePlus,
  Calendar,
  Building2,
  Save,
  CheckCircle2,
  AlertCircle,
  PackageCheck,
  CircleX,
  Layers,
  RotateCcw,
} from "lucide-react";
import { vaccinesApi } from "../../api";
import { useToast } from "../../context/ToastContext";
import StatCard from "../../components/StatCard";
import LoadingState from "../../components/LoadingState";

const LOCAL_STORAGE_KEY = "immunitrack_vaccine_inventory";

export const getLocalVaccineBatches = () => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveLocalVaccineBatch = (record) => {
  try {
    const current = getLocalVaccineBatches();
    const updated = [record, ...current];
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
};

const VACCINE_OPTIONS = [
  "BCG",
  "OPV",
  "Hepatitis B",
  "Pentavalent",
  "Rotavirus",
  "PCV",
  "IPV",
  "Measles / MR",
  "DPT Booster",
  "Other Vaccine",
];

const INITIAL_FORM = {
  vaccine_name: "BCG",
  batch_number: "",
  quantity_received: "",
  quantity_used: "0",
  expiry_date: "",
  manufacturer: "Serum Institute of India",
  storage_location: "Primary Health Centre Cold Storage",
  notes: "",
};

export default function VaccineEntry() {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const { notify } = useToast();

  const loadVaccines = async () => {
    setLoading(true);
    try {
      // The API is authoritative: it returns only the authenticated worker's
      // area inventory. Never merge unscoped browser-local records into it.
      const data = await vaccinesApi.list();
      setRecords(Array.isArray(data) ? data : []);
    } catch (error) {
      setRecords([]);
      notify(
        error?.response?.data?.detail || "Could not load area vaccine inventory. Please refresh and try again.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVaccines();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.vaccine_name || !formData.expiry_date) {
      notify("Please fill in vaccine name and expiry date.", "error");
      return;
    }

    setSubmitting(true);
    const newRecord = {
      vaccine_id: `VAC-${Date.now()}`,
      ...formData,
      quantity_received: Number(formData.quantity_received) || 0,
      quantity_used: Number(formData.quantity_used) || 0,
      created_at: new Date().toISOString(),
    };

    try {
      await vaccinesApi.create(newRecord);
      notify(`Vaccine batch ${formData.batch_number || formData.vaccine_name} saved successfully!`);
      setFormData(INITIAL_FORM);
      await loadVaccines();
    } catch (error) {
      notify(
        error?.response?.data?.detail || "Could not save the vaccine batch. Please try again.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getExpiryBadge = (expDateStr) => {
    if (!expDateStr) return <span className="text-xs text-ink-500">No Date</span>;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expDate = new Date(expDateStr);

    const diffDays = Math.ceil((expDate - today) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-risk-highBg text-risk-high border border-risk-high/30">
          <CircleX size={12} /> Expired
        </span>
      );
    }
    if (diffDays <= 7) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
          <AlertCircle size={12} /> Expiring in {diffDays} {diffDays === 1 ? "day" : "days"}
        </span>
      );
    }
    if (diffDays <= 30) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-risk-mediumBg text-risk-medium border border-risk-medium/30">
          <Calendar size={12} /> Expiring in 1 Month
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200">
        <CheckCircle2 size={12} /> Good Stock
      </span>
    );
  };

  const totalBatches = records.length;
  const totalReceived = records.reduce((acc, r) => acc + Number(r.quantity_received || 0), 0);
  const totalUsed = records.reduce((acc, r) => acc + Number(r.quantity_used || 0), 0);
  const totalTransferredIn = records.reduce((acc, r) => acc + Number(r.quantity_transferred_in || 0), 0);
  const totalTransferredOut = records.reduce((acc, r) => acc + Number(r.quantity_transferred_out || 0), 0);
  const totalAvailable = records.reduce((acc, r) => acc + Math.max(
    Number(r.quantity_received || 0) +
    Number(r.quantity_transferred_in || 0) -
    Number(r.quantity_used || 0) -
    Number(r.quantity_transferred_out || 0),
    0
  ), 0);

  if (loading) {
    return <LoadingState label="Loading vaccine records..." />;
  }

  return (
    <div className="flex flex-col gap-6 pb-10">
      {/* Page Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-ink-900 flex items-center gap-2.5">
            <Syringe className="text-brand-600" size={26} />
            Vaccine Data Entry & Management
          </h1>
          <p className="text-ink-500 text-sm mt-1">
            Log new vaccine batches, track expiry dates, and update cold storage inventory.
          </p>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard label="Total Batches" value={totalBatches} icon={Layers} />
        <StatCard label="Doses Received" value={totalReceived} icon={PackageCheck} />
        <StatCard label="Doses Used" value={totalUsed} icon={CheckCircle2} />
        <StatCard label="Transferred In" value={totalTransferredIn} icon={PackagePlus} />
        <StatCard label="Transferred Out" value={totalTransferredOut} icon={PackageCheck} />
        <StatCard label="Available Doses" value={totalAvailable} icon={Syringe} />
      </div>

      {/* Vaccine Entry Form */}
      <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-7">
        <div className="flex items-center justify-between pb-4 mb-6 border-b border-surface-border">
          <div className="flex items-center gap-2">
            <PackagePlus size={20} className="text-brand-600" />
            <h2 className="font-display font-semibold text-lg text-ink-900">
              Add New Vaccine Batch
            </h2>
          </div>
          <span className="text-xs text-ink-500 font-medium">
            Fill required details & click Save
          </span>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Vaccine Name */}
            <div>
              <label className="text-sm font-medium text-ink-700 mb-1.5 block">
                Vaccine Name <span className="text-risk-high">*</span>
              </label>
              <select
                name="vaccine_name"
                value={formData.vaccine_name}
                onChange={handleChange}
                className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 bg-white"
                required
              >
                {VACCINE_OPTIONS.map((vac) => (
                  <option key={vac} value={vac}>
                    {vac}
                  </option>
                ))}
              </select>
            </div>

            {/* Batch Number */}
            <div>
              <label className="text-sm font-medium text-ink-700 mb-1.5 block">
                Batch / Lot Number
              </label>
              <input
                type="text"
                name="batch_number"
                placeholder="e.g. BATCH-2025-08"
                value={formData.batch_number}
                onChange={handleChange}
                className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              />
            </div>

            {/* Expiry Date */}
            <div>
              <label className="text-sm font-medium text-ink-700 mb-1.5 block">
                Expiry Date <span className="text-risk-high">*</span>
              </label>
              <input
                type="date"
                name="expiry_date"
                value={formData.expiry_date}
                onChange={handleChange}
                className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
                required
              />
            </div>

            {/* Quantity Received */}
            <div>
              <label className="text-sm font-medium text-ink-700 mb-1.5 block">
                Quantity Received (Doses)
              </label>
              <input
                type="number"
                min="0"
                name="quantity_received"
                placeholder="e.g. 100"
                value={formData.quantity_received}
                onChange={handleChange}
                className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              />
            </div>

            {/* Quantity Used */}
            <div>
              <label className="text-sm font-medium text-ink-700 mb-1.5 block">
                Quantity Used (Doses)
              </label>
              <input
                type="number"
                min="0"
                name="quantity_used"
                placeholder="e.g. 20"
                value={formData.quantity_used}
                onChange={handleChange}
                className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              />
            </div>

            {/* Manufacturer */}
            <div>
              <label className="text-sm font-medium text-ink-700 mb-1.5 block">
                Manufacturer / Source
              </label>
              <input
                type="text"
                name="manufacturer"
                placeholder="e.g. Serum Institute of India"
                value={formData.manufacturer}
                onChange={handleChange}
                className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              />
            </div>
          </div>

          {/* Storage Location & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="text-sm font-medium text-ink-700 mb-1.5 block flex items-center gap-1.5">
                <Building2 size={15} className="text-ink-400" /> Storage Location / Cold Chain Unit
              </label>
              <input
                type="text"
                name="storage_location"
                placeholder="e.g. PHC Primary Cold Storage Box A"
                value={formData.storage_location}
                onChange={handleChange}
                className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-ink-700 mb-1.5 block">
                Additional Notes / VVM Status
              </label>
              <input
                type="text"
                name="notes"
                placeholder="e.g. VVM Stage 1 - Normal condition"
                value={formData.notes}
                onChange={handleChange}
                className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              />
            </div>
          </div>

          {/* Form Action Buttons */}
          <div className="flex items-center gap-3 pt-3 border-t border-surface-border">
            <button
              type="submit"
              disabled={submitting}
              className="bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg flex items-center gap-2 transition-colors text-sm"
            >
              <Save size={16} />
              {submitting ? "Saving Record..." : "Save Vaccine Data"}
            </button>

            <button
              type="button"
              onClick={() => setFormData(INITIAL_FORM)}
              className="border border-surface-border bg-white hover:bg-surface text-ink-700 font-medium px-4 py-2.5 rounded-lg flex items-center gap-2 transition-colors text-sm"
            >
              <RotateCcw size={15} /> Clear Form
            </button>
          </div>
        </form>
      </div>

      {/* Saved Vaccine Records Table */}
      <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-7">
        <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
          <div>
            <h2 className="font-display font-semibold text-lg text-ink-900">
              Area Vaccine Inventory & Expiry List
            </h2>
            <span className="text-xs text-ink-500">
              {records.length} batch {records.length === 1 ? "record" : "records"} in your assigned area
            </span>
          </div>
          <button
            type="button"
            onClick={loadVaccines}
            disabled={loading}
            className="border border-surface-border bg-white hover:bg-surface disabled:opacity-50 text-ink-700 font-medium px-4 py-2 rounded-lg text-sm"
          >
            {loading ? "Refreshing..." : "Refresh inventory"}
          </button>
        </div>

        {records.length === 0 ? (
          <div className="text-center py-10 border border-dashed border-surface-border rounded-xl">
            <Syringe size={36} className="mx-auto text-ink-300 mb-2" />
            <p className="text-ink-700 font-medium text-sm">No vaccine batches recorded yet</p>
            <p className="text-xs text-ink-500 mt-1">No vaccine batches are currently recorded for your assigned area.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-ink-700">
              <thead className="bg-surface text-ink-500 text-xs font-semibold uppercase tracking-wider border-b border-surface-border">
                <tr>
                  <th className="py-3 px-4">Vaccine</th>
                  <th className="py-3 px-4">Batch No.</th>
                  <th className="py-3 px-4">Received</th>
                  <th className="py-3 px-4">Used</th>
                  <th className="py-3 px-4">Transferred In</th>
                  <th className="py-3 px-4">Transferred Out</th>
                  <th className="py-3 px-4">Available</th>
                  <th className="py-3 px-4">Expiry Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Storage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {records.map((r, idx) => (
                  <tr key={r.vaccine_id || idx} className="hover:bg-surface/50 transition-colors">
                    <td className="py-3 px-4 font-semibold text-ink-900 flex items-center gap-2">
                      <Syringe size={15} className="text-brand-600" />
                      {r.vaccine_name}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">{r.batch_number || "—"}</td>
                    <td className="py-3 px-4 font-medium">{Number(r.quantity_received || 0)}</td>
                    <td className="py-3 px-4">{Number(r.quantity_used || 0)}</td>
                    <td className="py-3 px-4 text-emerald-700 font-semibold">{Number(r.quantity_transferred_in || 0)}</td>
                    <td className="py-3 px-4 text-amber-700 font-semibold">{Number(r.quantity_transferred_out || 0)}</td>
                    <td className="py-3 px-4 font-bold text-ink-900">
                      {Math.max(
                        Number(r.quantity_received || 0) +
                        Number(r.quantity_transferred_in || 0) -
                        Number(r.quantity_used || 0) -
                        Number(r.quantity_transferred_out || 0),
                        0
                      )}
                    </td>
                    <td className="py-3 px-4">{r.expiry_date || "—"}</td>
                    <td className="py-3 px-4">{getExpiryBadge(r.expiry_date)}</td>
                    <td className="py-3 px-4 text-xs text-ink-500">{r.storage_location || "PHC Cold Store"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
