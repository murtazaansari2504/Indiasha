import { useEffect, useState, useRef } from "react";
import { Search, Plus, Users, Upload, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { childrenApi } from "../../api";
import ChildCard from "../../components/ChildCard";
import LoadingState from "../../components/LoadingState";
import EmptyState from "../../components/EmptyState";
import { useToast } from "../../context/ToastContext";

const RISK_FILTERS = ["All", "High", "Medium", "Low"];
const AREA_FILTERS = ["All", "Urban", "Rural"];

export default function Children() {
  const [children, setChildren] = useState([]);
  const [search, setSearch] = useState("");
  const [risk, setRisk] = useState("All");
  const [area, setArea] = useState("All");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const { notify } = useToast();

  const fetchChildren = () => {
    setLoading(true);
    childrenApi
      .list({ risk, search: search || undefined })
      .then(setChildren)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchChildren();
  }, [risk, search]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);

    // Read as Data URL (Base64) to handle binary Excel .xlsx / .xls files
    const readerBase64 = new FileReader();

    readerBase64.onload = (evtBase) => {
      const dataUrl = evtBase.target?.result || "";

      // Also read text content for CSV/SVG/JSON fallback
      const readerText = new FileReader();
      readerText.onload = async (evtText) => {
        const textContent = evtText.target?.result || "";

        try {
          const res = await childrenApi.importFile({
            file_content_base64: String(dataUrl),
            file_content_text: String(textContent),
            filename: file.name,
          });

          notify(
            `Imported successfully! ${res.records_created || 1} child ${
              res.records_created === 1 ? "record" : "records"
            } saved to MongoDB.`
          );
          fetchChildren();
        } catch {
          notify("Failed to parse & import file into MongoDB. Try CSV, Excel, or SVG.", "error");
        } finally {
          setUploading(false);
          if (fileInputRef.current) {
            fileInputRef.current.value = "";
          }
        }
      };

      readerText.readAsText(file);
    };

    readerBase64.readAsDataURL(file);
  };

  const handleCleanGarbled = async () => {
    try {
      const res = await childrenApi.cleanGarbled();
      notify(`Cleaned ${res.deleted_count || 0} garbled test entries from MongoDB.`);
      fetchChildren();
    } catch {
      notify("Could not clean garbled entries.", "error");
    }
  };

  const visible = children.filter((c) => area === "All" || c.area_type === area);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-ink-900">Children</h1>
          <p className="text-ink-500 text-sm mt-1">All children assigned to you.</p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Hidden File Input supporting Excel, CSV, SVG, JSON */}
          <input
            type="file"
            ref={fileInputRef}
            accept=".xlsx,.xls,.csv,.svg,.xml,.json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="border border-surface-border bg-white hover:bg-surface text-ink-700 font-semibold px-3.5 py-2.5 rounded-lg flex items-center gap-2 transition-colors text-sm shadow-xs"
            title="Import Excel (.xlsx), CSV, or SVG files into MongoDB"
          >
            <Upload size={16} className="text-brand-600" />
            {uploading ? "Importing..." : "Import File / SVG"}
          </button>

          <button
            onClick={handleCleanGarbled}
            className="border border-surface-border bg-white hover:bg-risk-highBg hover:text-risk-high text-ink-500 font-medium px-2.5 py-2.5 rounded-lg transition-colors text-xs flex items-center gap-1"
            title="Purge any invalid garbled test entries from database"
          >
            <Trash2 size={15} />
            Clean Garbled
          </button>

          <button
            onClick={() => navigate("/app/children/new")}
            className="bg-brand-600 hover:bg-brand-700 text-white font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2 transition-colors text-sm"
          >
            <Plus size={16} /> Add New Child
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-300" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by child name, ID, or parent name"
            className="w-full border border-surface-border rounded-lg pl-9 pr-3.5 py-2.5 text-sm focus:border-brand-500 outline-none bg-white"
          />
        </div>
        <select value={risk} onChange={(e) => setRisk(e.target.value)} className="border border-surface-border rounded-lg px-3.5 py-2.5 text-sm bg-white">
          {RISK_FILTERS.map((r) => <option key={r} value={r}>{r === "All" ? "All Risk Levels" : `${r} Risk`}</option>)}
        </select>
        <select value={area} onChange={(e) => setArea(e.target.value)} className="border border-surface-border rounded-lg px-3.5 py-2.5 text-sm bg-white">
          {AREA_FILTERS.map((a) => <option key={a} value={a}>{a === "All" ? "Urban & Rural" : a}</option>)}
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No children found"
          description="Try adjusting your filters, importing an Excel/CSV/SVG file, or registering a new child."
          action={
            <div className="flex items-center gap-3">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="border border-surface-border bg-white hover:bg-surface text-ink-700 font-semibold px-4 py-2 rounded-lg text-sm"
              >
                Import Excel / File
              </button>
              <button
                onClick={() => navigate("/app/children/new")}
                className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2 rounded-lg"
              >
                Add New Child
              </button>
            </div>
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((c, idx) => <ChildCard key={c.child_id || c._id || c.id || idx} child={c} />)}
        </div>
      )}
    </div>
  );
}
