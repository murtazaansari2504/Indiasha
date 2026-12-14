import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import RiskBadge from "./RiskBadge";
import RiskRing from "./RiskRing";

export default function PriorityTable({ rows = [], compact = false }) {
  const navigate = useNavigate();

  if (rows.length === 0) return null;

  const getChildId = (c) => c?.child_id || c?._id || c?.id;
  const getChildName = (c) => c?.name || c?.child_name || "Child";
  const getDue = (c) => c?.next_vaccine_due_month || c?.due_date || "Month 6";

  return (
    <>
      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-ink-500 border-b border-surface-border">
              <th className="py-2.5 pr-4 font-medium">#</th>
              <th className="py-2.5 pr-4 font-medium">Child</th>
              <th className="py-2.5 pr-4 font-medium">Risk</th>
              {!compact && <th className="py-2.5 pr-4 font-medium">Dropout Probability</th>}
              <th className="py-2.5 pr-4 font-medium">Next Dose</th>
              <th className="py-2.5 pr-4 font-medium">Due Date</th>
              {!compact && <th className="py-2.5 pr-4 font-medium">Status</th>}
              <th className="py-2.5 pr-4 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c, i) => {
              const id = getChildId(c);
              const name = getChildName(c);
              const due = getDue(c);
              return (
                <tr
                  key={id || i}
                  className="border-b border-surface-border last:border-0 hover:bg-brand-50/40 cursor-pointer"
                  onClick={() => id && navigate(`/app/children/${id}`)}
                >
                  <td className="py-3 pr-4 text-ink-500">{c.priority_rank || i + 1}</td>
                  <td className="py-3 pr-4">
                    <div className="font-medium text-ink-900">{name}</div>
                    <div className="text-xs text-ink-500">{id}</div>
                  </td>
                  <td className="py-3 pr-4"><RiskBadge level={c.risk_level} /></td>
                  {!compact && (
                    <td className="py-3 pr-4">
                      <RiskRing probability={c.dropout_probability} level={c.risk_level} size={40} strokeWidth={4} />
                    </td>
                  )}
                  <td className="py-3 pr-4 text-ink-700">{due}</td>
                  <td className="py-3 pr-4 text-ink-700">{due}</td>
                  {!compact && (
                    <td className="py-3 pr-4">
                      <span className="text-xs text-ink-500 capitalize">{c.vaccination_status?.replace("_", " ") || "active"}</span>
                    </td>
                  )}
                  <td className="py-3 pr-4 text-right">
                    <ChevronRight size={16} className="text-ink-300" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden flex flex-col gap-3">
        {rows.map((c, i) => {
          const id = getChildId(c);
          const name = getChildName(c);
          const due = getDue(c);
          return (
            <div
              key={id || i}
              className="rounded-xl border border-surface-border p-4 flex items-center gap-3 active:bg-brand-50/40 cursor-pointer"
              onClick={() => id && navigate(`/app/children/${id}`)}
            >
              <RiskRing probability={c.dropout_probability} level={c.risk_level} size={48} strokeWidth={4} />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-ink-900 truncate">{name}</div>
                <div className="text-xs text-ink-500 mb-1">{id}</div>
                <RiskBadge level={c.risk_level} />
              </div>
              <div className="text-right text-xs text-ink-500">
                <div>Next dose</div>
                <div className="font-medium text-ink-700">{due}</div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
