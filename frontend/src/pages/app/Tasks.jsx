import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { tasksApi } from "../../api";
import { useToast } from "../../context/ToastContext";

const STATUS_OPTIONS = ["All", "Pending", "In Progress", "Completed"];

const PRIORITY_BADGE = {
  High: "bg-red-50 text-red-700 border-red-200",
  Medium: "bg-amber-50 text-amber-700 border-amber-200",
  Low: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const STATUS_BADGE = {
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  "In Progress": "bg-blue-50 text-blue-700 border-blue-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("All");
  const [isExporting, setIsExporting] = useState(false);
  const { notify } = useToast();
  const navigate = useNavigate();

  const loadTasks = async () => {
    setLoading(true);
    try {
      const data = await tasksApi.list(statusFilter);
      setTasks(data || []);
    } catch (err) {
      console.error(err);
      notify("Failed to load tasks from database.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, [statusFilter]);

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      await tasksApi.update(taskId, newStatus);
      notify(`Task marked as ${newStatus}`);
      loadTasks();
    } catch (err) {
      console.error(err);
      notify("Failed to update task status.");
    }
  };

  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";
      const downloadUrl = `${API_URL}/tasks/export`;

      // Trigger standard browser download stream
      const response = await fetch(downloadUrl);
      if (!response.ok) throw new Error("Export failed");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `tasks_export_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);

      notify("Tasks data exported successfully!");
    } catch (error) {
      console.error(error);
      notify("Failed to export data from MongoDB.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto w-full">
      {/* Top Header with Export Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-ink-900">
            Field Tasks & Follow-ups
          </h1>
          <p className="text-ink-500 text-sm mt-1">
            Manage home visits, follow-up actions, and export records directly from MongoDB.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleExportCSV}
            disabled={isExporting}
            className="inline-flex items-center gap-2 bg-white hover:bg-surface border border-surface-border text-ink-800 font-semibold px-4 py-2.5 rounded-lg shadow-soft transition-all text-sm cursor-pointer disabled:opacity-60"
          >
            {isExporting ? (
              <div className="w-4 h-4 rounded-full border-2 border-brand-600 border-t-transparent animate-spin" />
            ) : (
              <svg className="w-4 h-4 text-brand-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            )}
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt}
            onClick={() => setStatusFilter(opt)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              statusFilter === opt
                ? "bg-brand-600 text-white shadow-soft"
                : "bg-white text-ink-600 hover:bg-surface border border-surface-border"
            }`}
          >
            {opt}
          </button>
        ))}
      </div>

      {/* Tasks Table */}
      <div className="bg-white rounded-xl2 border border-surface-border shadow-soft overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-brand-600 border-t-transparent animate-spin" />
            <p className="text-sm text-ink-500 font-medium">Loading tasks from database...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center p-6">
            <div className="w-12 h-12 rounded-full bg-surface flex items-center justify-center mb-3 text-ink-400">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="font-semibold text-ink-900">No tasks found</p>
            <p className="text-sm text-ink-500 mt-1">There are no tasks matching the selected filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-surface-border bg-surface text-xs font-semibold text-ink-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Child Name</th>
                  <th className="py-3 px-4">Task Type</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border text-sm">
                {tasks.map((task) => {
                  const targetId = task.child_id || task.id || task._id;
                  return (
                    <tr key={task._id || task.id} className="hover:bg-surface/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div
                          className={`font-semibold text-ink-900 ${targetId ? "cursor-pointer hover:text-brand-600 hover:underline" : ""}`}
                          onClick={() => targetId && navigate(`/app/children/${targetId}`)}
                        >
                          {task.child_name || task.name || "Child"}
                        </div>
                        <div className="text-xs text-ink-400 font-mono">{targetId}</div>
                      </td>
                    <td className="py-3.5 px-4 text-ink-700">{task.task_type || "Follow-up visit"}</td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.Medium}`}>
                        {task.priority || "Medium"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-ink-600">{task.due_date || "—"}</td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${STATUS_BADGE[task.status] || STATUS_BADGE.Pending}`}>
                        {task.status || "Pending"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {task.status !== "Completed" ? (
                        <button
                          onClick={() => handleStatusChange(task._id, "Completed")}
                          className="text-xs font-semibold text-brand-600 hover:text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          Mark Done
                        </button>
                      ) : (
                        <span className="text-xs text-ink-400 font-medium">Completed</span>
                      )}
                    </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}