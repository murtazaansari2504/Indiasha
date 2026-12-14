import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { priorityApi } from "../../api";
import PriorityTable from "../../components/PriorityTable";
import LoadingState from "../../components/LoadingState";
import EmptyState from "../../components/EmptyState";
import { Users } from "lucide-react";

const FILTERS = ["All", "High Risk", "Medium Risk", "Low Risk", "Due Today", "Due Soon", "Overdue"];

export default function PriorityList() {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    priorityApi.list(filter).then(setRows).finally(() => setLoading(false));
  }, [filter]);

  const visible = rows.filter(
    (r) =>
      !search ||
      r.name?.toLowerCase().includes(search.toLowerCase()) ||
      r.child_id?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-ink-900">Priority List</h1>
        <p className="text-ink-500 text-sm mt-1">Which children should you focus on first?</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-300" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by child name or ID"
            className="w-full border border-surface-border rounded-lg pl-9 pr-3.5 py-2.5 text-sm focus:border-brand-500 outline-none bg-white"
          />
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`flex-shrink-0 text-sm font-medium px-3.5 py-2 rounded-lg border transition-colors ${
              filter === f
                ? "bg-brand-600 text-white border-brand-600"
                : "bg-white text-ink-700 border-surface-border hover:bg-surface"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
        {loading ? (
          <LoadingState />
        ) : visible.length === 0 ? (
          <EmptyState icon={Users} title="No children match this filter" description="Try a different filter or search term." />
        ) : (
          <PriorityTable rows={visible} />
        )}
      </div>
    </div>
  );
}
