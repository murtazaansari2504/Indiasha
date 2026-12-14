import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminApi } from "../../api";
import { useAuth } from "../../context/AuthContext";

const emptyForm = {
  name: "",
  phone: "",
  asha_id: "",
  state: "",
  district: "",
  assigned_area: "",
};

function StatCard({ title, value }) {
  return (
    <div className="bg-white border border-surface-border rounded-xl p-5 shadow-sm">
      <p className="text-sm text-ink-500">{title}</p>
      <p className="text-3xl font-bold text-ink-900 mt-2">{value}</p>
    </div>
  );
}

export default function AdminDashboard() {
  const { asha, logout } = useAuth();
  const navigate = useNavigate();

  const [workers, setWorkers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [credentials, setCredentials] = useState([]);
  const [csvErrors, setCsvErrors] = useState([]);

  const refreshWorkers = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await adminApi.listWorkers();
      setWorkers(data.filter((worker) => worker.role === "asha"));
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not load ASHA accounts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshWorkers();
  }, []);

  const updateField = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const createWorker = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    setCredentials([]);
    setCsvErrors([]);

    try {
      const result = await adminApi.createWorker({
        ...form,
        asha_id: form.asha_id.trim() || null,
      });

      setMessage(result.message || "ASHA account created.");
      setCredentials([{
        name: result.asha.name,
        asha_id: result.asha.asha_id,
        phone: result.asha.phone,
        initial_password: result.initial_password,
      }]);
      setForm(emptyForm);
      await refreshWorkers();
    } catch (err) {
      setError(err?.response?.data?.detail || "Account creation failed.");
    } finally {
      setBusy(false);
    }
  };

  const uploadCsv = async (event) => {
    event.preventDefault();

    if (!selectedFile) {
      setError("Please select a CSV file first.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");
    setCredentials([]);
    setCsvErrors([]);

    try {
      const result = await adminApi.uploadCsv(selectedFile);
      setMessage(
        `CSV processed. Created: ${result.created_count}; Errors: ${result.error_count}.`
      );
      setCredentials(result.created_accounts || []);
      setCsvErrors(result.errors || []);
      setSelectedFile(null);
      event.target.reset();
      await refreshWorkers();
    } catch (err) {
      setError(err?.response?.data?.detail || "CSV upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (worker) => {
    const nextStatus = !worker.is_active;
    const confirmed = window.confirm(
      `${nextStatus ? "Activate" : "Deactivate"} ${worker.name}'s account?`
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await adminApi.setStatus(worker.asha_id, nextStatus);
      setMessage(`${worker.name}'s account status was updated.`);
      await refreshWorkers();
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not update account status.");
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async (worker) => {
    const confirmed = window.confirm(
      `Generate a new temporary password for ${worker.name}?`
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setMessage("");
    setCredentials([]);

    try {
      const result = await adminApi.resetPassword(worker.asha_id);
      setMessage(result.message || "Password reset successfully.");
      setCredentials([{
        name: worker.name,
        asha_id: worker.asha_id,
        phone: worker.phone,
        initial_password: result.initial_password,
      }]);
    } catch (err) {
      setError(err?.response?.data?.detail || "Password reset failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const activeCount = workers.filter((worker) => worker.is_active).length;
  const inactiveCount = workers.length - activeCount;

  return (
    <div className="min-h-screen bg-surface">
      <header className="bg-white border-b border-surface-border">
        <div className="max-w-7xl mx-auto px-5 py-4 flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-xl font-bold text-ink-900">ImmuniTrack Admin</h1>
            <p className="text-sm text-ink-500">
              Administrator: {asha?.name} � {asha?.asha_id}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="px-4 py-2 rounded-lg border border-surface-border text-sm font-medium hover:bg-surface"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-5 py-8 space-y-8">
        <section>
          <h2 className="text-lg font-bold text-ink-900 mb-4">Account Overview</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Total ASHA Workers" value={workers.length} />
            <StatCard title="Active Accounts" value={activeCount} />
            <StatCard title="Inactive Accounts" value={inactiveCount} />
          </div>
        </section>

        <section className="bg-white border border-surface-border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-ink-900 mb-1">Vaccine Inventory</h2>
            <p className="text-sm text-ink-500">View and manage vaccine stock across all areas, monitor expiry and low-stock alerts, and review stock transfers.</p>
          </div>
          <button type="button" onClick={() => navigate("/admin/inventory")} className="shrink-0 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold px-5 py-2.5">
            Manage Inventory
          </button>
        </section>

        {error && (
          <div role="alert" className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div role="status" className="rounded-lg bg-green-50 border border-green-200 p-3 text-sm text-green-800">
            {message}
          </div>
        )}

        {credentials.length > 0 && (
          <section className="bg-white border border-surface-border rounded-xl p-5">
            <h2 className="font-bold text-ink-900 mb-2">Temporary Login Credentials</h2>
            <p className="text-sm text-ink-500 mb-4">
              Share each temporary password securely with the corresponding worker.
              It is displayed here only because the creation/reset API returns it once.
            </p>
            <div className="space-y-3">
              {credentials.map((account) => (
                <div key={account.asha_id} className="border border-surface-border rounded-lg p-4">
                  <p className="font-semibold">{account.name} � {account.asha_id}</p>
                  <p className="text-sm text-ink-500">Phone: {account.phone}</p>
                  <p className="text-sm mt-2 break-all">
                    Temporary password: <code className="font-bold">{account.initial_password}</code>
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {csvErrors.length > 0 && (
          <section className="bg-white border border-surface-border rounded-xl p-5">
            <h2 className="font-bold text-ink-900 mb-3">CSV Import Errors</h2>
            <ul className="list-disc pl-5 text-sm text-red-700 space-y-1">
              {csvErrors.map((item, index) => (
                <li key={`${item.line}-${index}`}>
                  Row {item.line}: {item.reason}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-surface-border rounded-xl p-5">
            <h2 className="text-lg font-bold text-ink-900 mb-1">Create ASHA Account</h2>
            <p className="text-sm text-ink-500 mb-5">
              Create an account for one authorized ASHA worker.
            </p>

            <form onSubmit={createWorker} className="space-y-3">
              {[
                ["name", "Full name", "text"],
                ["phone", "10-digit phone number", "tel"],
                ["asha_id", "ASHA ID (optional)", "text"],
                ["state", "State", "text"],
                ["district", "District", "text"],
                ["assigned_area", "Assigned area / village", "text"],
              ].map(([name, label, type]) => (
                <div key={name}>
                  <label className="block text-sm font-medium text-ink-700 mb-1">
                    {label}
                  </label>
                  <input
                    name={name}
                    type={type}
                    required={name !== "asha_id"}
                    value={form[name]}
                    onChange={updateField}
                    minLength={name === "phone" ? 10 : undefined}
                    maxLength={name === "phone" ? 16 : undefined}
                    className="w-full border border-surface-border rounded-lg px-3 py-2.5 text-sm outline-none focus:border-brand-500"
                  />
                </div>
              ))}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold py-2.5 disabled:opacity-60"
              >
                {busy ? "Please wait..." : "Create ASHA Account"}
              </button>
            </form>
          </div>

          <div className="bg-white border border-surface-border rounded-xl p-5">
            <h2 className="text-lg font-bold text-ink-900 mb-1">Bulk CSV Upload</h2>
            <p className="text-sm text-ink-500 mb-4">
              Upload a UTF-8 CSV file containing ASHA worker details.
            </p>

            <div className="rounded-lg bg-surface p-3 text-xs text-ink-700 mb-4 overflow-x-auto">
              name,phone,asha_id,state,district,assigned_area
              <br />
              Worker One,9876543210,ASHA001,Madhya Pradesh,Sehore,Village A
            </div>

            <form onSubmit={uploadCsv} className="space-y-4">
              <input
                type="file"
                accept=".csv,text/csv"
                required
                onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
                className="block w-full text-sm"
              />

              <button
                type="submit"
                disabled={busy || !selectedFile}
                className="w-full rounded-lg border border-brand-600 text-brand-700 hover:bg-brand-50 font-semibold py-2.5 disabled:opacity-50"
              >
                {busy ? "Uploading..." : "Upload CSV"}
              </button>
            </form>
          </div>
        </section>

        <section className="bg-white border border-surface-border rounded-xl overflow-hidden">
          <div className="p-5 flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink-900">ASHA Worker Accounts</h2>
              <p className="text-sm text-ink-500">Manage provisioned worker accounts.</p>
            </div>
            <button
              onClick={refreshWorkers}
              disabled={loading || busy}
              className="px-4 py-2 rounded-lg border border-surface-border text-sm hover:bg-surface disabled:opacity-50"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="p-5 text-sm text-ink-500">Loading accounts...</p>
          ) : workers.length === 0 ? (
            <p className="p-5 text-sm text-ink-500">No ASHA worker accounts have been created yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-surface text-ink-600">
                  <tr>
                    <th className="p-3">Worker</th>
                    <th className="p-3">ASHA ID</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Assigned Area</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {workers.map((worker) => (
                    <tr key={worker.asha_id} className="border-t border-surface-border">
                      <td className="p-3 font-medium">{worker.name}</td>
                      <td className="p-3">{worker.asha_id}</td>
                      <td className="p-3">{worker.phone}</td>
                      <td className="p-3">
                        {[worker.assigned_area, worker.district, worker.state]
                          .filter(Boolean).join(", ")}
                      </td>
                      <td className="p-3">
                        <span className={worker.is_active ? "text-green-700" : "text-red-700"}>
                          {worker.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            disabled={busy}
                            onClick={() => toggleStatus(worker)}
                            className="text-xs px-2.5 py-1.5 rounded border border-surface-border hover:bg-surface disabled:opacity-50"
                          >
                            {worker.is_active ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => resetPassword(worker)}
                            className="text-xs px-2.5 py-1.5 rounded border border-surface-border hover:bg-surface disabled:opacity-50"
                          >
                            Reset Password
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
