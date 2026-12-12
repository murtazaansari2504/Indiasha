import { useNavigate } from "react-router-dom";
import { Calendar } from "lucide-react";
import RiskBadge from "./RiskBadge";

const STATUS_STYLE = {
  Pending: "bg-risk-mediumBg text-risk-medium",
  "In Progress": "bg-brand-50 text-brand-700",
  Completed: "bg-surface border border-surface-border text-ink-500",
};

export default function TaskCard({ task, onAdvance }) {
  const navigate = useNavigate();
  const targetId = task?.child_id || task?.id || task?._id;
  const displayName = task?.child_name || task?.name || task?.child_id || "Child";

  return (
    <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <div>
          <div className="font-medium text-ink-900">{displayName}</div>
          <div className="text-xs text-ink-500">{task.task_type}</div>
        </div>
        <RiskBadge level={task.priority} />
      </div>
      <div className="flex items-center gap-1.5 text-xs text-ink-500">
        <Calendar size={13} /> Due {task.due_date}
      </div>
      <div className="flex items-center justify-between pt-2 border-t border-surface-border">
        <span className={`text-xs font-medium px-2 py-1 rounded-full ${STATUS_STYLE[task.status]}`}>
          {task.status}
        </span>
        <div className="flex gap-2">
          {targetId && (
            <button
              onClick={() => navigate(`/app/children/${targetId}`)}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 cursor-pointer"
            >
              View Child
            </button>
          )}
          {task.status !== "Completed" && (
            <button
              onClick={() => onAdvance(task)}
              className="text-xs font-medium text-ink-700 hover:text-ink-900 cursor-pointer"
            >
              {task.status === "Pending" ? "Start" : "Complete"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
