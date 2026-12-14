import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { vaccinesApi } from "../../api";

const emptyBatch = {
  vaccine_name: "BCG",
  batch_number: "",
  quantity_received: "",
  quantity_used: "0",
  expiry_date: "",
  manufacturer: "",
  storage_location: "",
  notes: "",
  state: "",
  district: "",
  assigned_area: "",
};

const styles = {
  page: { maxWidth: 1400, margin: "0 auto", padding: "28px 24px", color: "#172033" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 24 },
  title: { margin: 0, fontSize: 28, fontWeight: 750 },
  muted: { color: "#64748b", fontSize: 13 },
  button: { border: 0, borderRadius: 8, padding: "10px 14px", background: "#1d4ed8", color: "white", cursor: "pointer", fontWeight: 600 },
  secondary: { border: "1px solid #cbd5e1", borderRadius: 8, padding: "9px 12px", background: "white", color: "#1e293b", cursor: "pointer", fontWeight: 600 },
  card: { background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: 18 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 22 },
  field: { display: "flex", flexDirection: "column", gap: 6, minWidth: 0 },
  label: { fontSize: 12, fontWeight: 650, color: "#475569" },
  input: { width: "100%", boxSizing: "border-box", padding: "9px 10px", border: "1px solid #cbd5e1", borderRadius: 7, background: "white", color: "#0f172a" },
  tableWrap: { overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 10 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 1450 },
  th: { textAlign: "left", padding: "12px 10px", background: "#f8fafc", color: "#475569", borderBottom: "1px solid #e2e8f0", whiteSpace: "nowrap" },
  td: { padding: "11px 10px", borderBottom: "1px solid #eef2f7", verticalAlign: "top" },
  notice: { padding: 12, borderRadius: 8, marginBottom: 16, background: "#eff6ff", color: "#1e40af" },
  error: { padding: 12, borderRadius: 8, marginBottom: 16, background: "#fef2f2", color: "#991b1b" },
};

function field(label, value, onChange, options = {}) {
  return (
    <label style={styles.field}>
      <span style={styles.label}>{label}</span>
      <input
        style={styles.input}
        type={options.type || "text"}
        min={options.min}
        step={options.step}
        required={options.required}
        value={value}
        placeholder={options.placeholder || ""}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export default function AdminInventory() {
  const navigate = useNavigate();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [filters, setFilters] = useState({ state: "", district: "", assigned_area: "" });
  const [batch, setBatch] = useState(emptyBatch);
  const [adjustments, setAdjustments] = useState({});
  const [lowStockThreshold, setLowStockThreshold] = useState("10");
  const [vaccineFilter, setVaccineFilter] = useState("");
  const [transfer, setTransfer] = useState({
    source_vaccine_id: "", quantity: "", state: "", district: "", assigned_area: "", storage_location: "",
  });

  const loadInventory = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await vaccinesApi.list();
      setRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not load inventory. Please check the server and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const filteredRecords = useMemo(() => records.filter((item) =>
    (!filters.state || item.state === filters.state) &&
    (!filters.district || item.district === filters.district) &&
    (!filters.assigned_area || item.assigned_area === filters.assigned_area) &&
    (!vaccineFilter || item.vaccine_name === vaccineFilter)
  ), [records, filters, vaccineFilter]);

  const distinct = (key) => [...new Set(records.map((r) => r[key]).filter(Boolean))].sort();

  const totals = useMemo(() => filteredRecords.reduce((acc, item) => {
    const received = Number(item.quantity_received || 0);
    const used = Number(item.quantity_used || 0);
    const transferred = Number(item.quantity_transferred_out || 0);
    acc.received += received;
    acc.used += used;
    acc.available += Math.max(received - used - transferred, 0);
    return acc;
  }, { received: 0, used: 0, available: 0 }), [filteredRecords]);

  const setBatchField = (key, value) => setBatch((old) => ({ ...old, [key]: value }));
  const setAdjustment = (id, key, value) => setAdjustments((old) => ({
    ...old,
    [id]: { ...(old[id] || { received: "", used: "" }), [key]: value },
  }));

  const createBatch = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        ...batch,
        quantity_received: Number(batch.quantity_received),
        quantity_used: Number(batch.quantity_used || 0),
      };
      const result = await vaccinesApi.create(payload);
      setMessage(result?.message || "Inventory batch created.");
      setBatch(emptyBatch);
      await loadInventory();
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not create the inventory batch.");
    } finally {
      setSaving(false);
    }
  };

  const adjustBatch = async (item, kind) => {
    const id = item.vaccine_id || item._id;
    const draft = adjustments[id] || {};
    const amount = Number(kind === "received" ? draft.received : draft.used);
    if (!Number.isInteger(amount) || amount <= 0) {
      setError("Enter a positive whole-number quantity before submitting an adjustment.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = kind === "received"
        ? { quantity_received_delta: amount, quantity_used_delta: 0 }
        : { quantity_received_delta: 0, quantity_used_delta: amount };
      const result = await vaccinesApi.adjust(id, payload);
      setMessage(result?.message || "Stock adjustment recorded.");
      setAdjustments((old) => ({ ...old, [id]: { received: "", used: "" } }));
      await loadInventory();
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not record the stock adjustment.");
    } finally {
      setSaving(false);
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const threshold = Math.max(0, Number(lowStockThreshold) || 0);
  const availableFor = (item) => Math.max(
    Number(item.quantity_received || 0) + Number(item.quantity_transferred_in || 0) - Number(item.quantity_used || 0) - Number(item.quantity_transferred_out || 0), 0
  );
  const expiryState = (item) => {
    const expiry = String(item.expiry_date || "").slice(0, 10);
    if (!expiry) return "No expiry date";
    if (expiry < today) return "Expired";
    const days = Math.ceil((new Date(`${expiry}T00:00:00Z`) - new Date(`${today}T00:00:00Z`)) / 86400000);
    if (days <= 30) return "Expiring soon";
    return "Valid";
  };
  const lowStockRecords = filteredRecords.filter((item) => Number(item.quantity_received || 0) + Number(item.quantity_transferred_in || 0) > 0 && availableFor(item) <= threshold && expiryState(item) !== "Expired");
  const expiredRecords = filteredRecords.filter((item) => expiryState(item) === "Expired" && availableFor(item) > 0);
  const expiringRecords = filteredRecords.filter((item) => expiryState(item) === "Expiring soon" && availableFor(item) > 0);

  const setTransferField = (key, value) => setTransfer((old) => ({ ...old, [key]: value }));
  const submitTransfer = async (event) => {
    event.preventDefault();
    const amount = Number(transfer.quantity);
    if (!transfer.source_vaccine_id || !Number.isInteger(amount) || amount <= 0) {
      setError("Select a source batch and enter a positive whole-number transfer quantity.");
      return;
    }
    if (!transfer.state.trim() || !transfer.district.trim() || !transfer.assigned_area.trim()) {
      setError("Enter the destination state, district and assigned area.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await vaccinesApi.transfer({ ...transfer, quantity: amount });
      setMessage(`${result?.message || "Stock transfer completed."} Reference: ${result?.transfer_id || "—"}`);
      setTransfer({ source_vaccine_id: "", quantity: "", state: "", district: "", assigned_area: "", storage_location: "" });
      await loadInventory();
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not transfer stock.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={{ ...styles.muted, margin: "0 0 5px" }}>Administration</p>
          <h1 style={styles.title}>Vaccine Inventory</h1>
          <p style={{ ...styles.muted, margin: "7px 0 0" }}>All-area inventory overview and stock transaction audit.</p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button style={styles.secondary} onClick={() => navigate("/admin")}>Back to Admin Dashboard</button>
          <button style={styles.secondary} onClick={loadInventory}>Refresh</button>
        </div>
      </header>

      {message && <div style={styles.notice}>{message}</div>}
      {error && <div style={styles.error}>{error}</div>}

      <section style={styles.grid}>
        {[
          ["Batches in view", filteredRecords.length],
          ["Total received", totals.received],
          ["Total used", totals.used],
          ["Transferred in", totals.transferredIn],
          ["Transferred out", totals.transferredOut],
          ["Available stock", totals.available],
        ].map(([label, value]) => (
          <div key={label} style={styles.card}>
            <div style={styles.muted}>{label}</div>
            <div style={{ fontSize: 27, fontWeight: 750, marginTop: 8 }}>{value}</div>
          </div>
        ))}
      </section>

      <section style={{ ...styles.card, marginBottom: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: "0 0 5px", fontSize: 18 }}>Stock alerts</h2>
            <p style={{ ...styles.muted, margin: 0 }}>Alerts are calculated from the currently selected filters.</p>
          </div>
          <label style={{ ...styles.field, width: 180 }}>
            <span style={styles.label}>Low-stock threshold (units)</span>
            <input style={styles.input} type="number" min="0" step="1" value={lowStockThreshold} onChange={(e) => setLowStockThreshold(e.target.value)} />
          </label>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginTop: 14 }}>
          {[["Low-stock batches", lowStockRecords.length], ["Expiring within 30 days", expiringRecords.length], ["Expired batches with stock", expiredRecords.length]].map(([label, value]) => (
            <div key={label} style={{ border: "1px solid #e2e8f0", borderRadius: 9, padding: 13 }}>
              <div style={styles.muted}>{label}</div>
              <strong style={{ display: "block", fontSize: 24, marginTop: 5 }}>{value}</strong>
            </div>
          ))}
        </div>
        {(lowStockRecords.length > 0 || expiringRecords.length > 0 || expiredRecords.length > 0) && (
          <ul style={{ marginBottom: 0, color: "#475569", fontSize: 13 }}>
            {lowStockRecords.map((item) => <li key={`low-${item.vaccine_id || item._id}`}>Low stock: {item.vaccine_name} / {item.batch_number} — {availableFor(item)} available.</li>)}
            {expiringRecords.map((item) => <li key={`exp-${item.vaccine_id || item._id}`}>Expiring soon: {item.vaccine_name} / {item.batch_number} — {item.expiry_date}.</li>)}
            {expiredRecords.map((item) => <li key={`old-${item.vaccine_id || item._id}`}>Expired stock: {item.vaccine_name} / {item.batch_number} — {availableFor(item)} units must not be used.</li>)}
          </ul>
        )}
      </section>

      <section style={{ ...styles.card, marginBottom: 22 }}>
        <h2 style={{ margin: "0 0 14px", fontSize: 18 }}>Filter inventory by area</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
          <label style={styles.field}>
            <span style={styles.label}>Vaccine</span>
            <select style={styles.input} value={vaccineFilter} onChange={(e) => setVaccineFilter(e.target.value)}>
              <option value="">All vaccines</option>
              {[...new Set(records.map((r) => r.vaccine_name).filter(Boolean))].sort().map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          {["state", "district", "assigned_area"].map((key) => (
            <label key={key} style={styles.field}>
              <span style={styles.label}>{key === "assigned_area" ? "Assigned area" : key[0].toUpperCase() + key.slice(1)}</span>
              <select
                style={styles.input}
                value={filters[key]}
                onChange={(e) => setFilters((old) => ({ ...old, [key]: e.target.value }))}
              >
                <option value="">All {key === "assigned_area" ? "areas" : `${key}s`}</option>
                {distinct(key).map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
          ))}
        </div>
        <button style={{ ...styles.secondary, marginTop: 12 }} onClick={() => { setFilters({ state: "", district: "", assigned_area: "" }); setVaccineFilter(""); }}>
          Clear filters
        </button>
      </section>

      <section style={{ ...styles.card, marginBottom: 22 }}>
        <h2 style={{ margin: "0 0 14px", fontSize: 18 }}>Add inventory batch</h2>
        <p style={{ ...styles.muted, marginTop: 0 }}>Admin must specify the state, district, and assigned area for each new batch.</p>
        <form onSubmit={createBatch}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
            <label style={styles.field}>
              <span style={styles.label}>Vaccine</span>
              <select style={styles.input} value={batch.vaccine_name} onChange={(e) => setBatchField("vaccine_name", e.target.value)}>
                {["BCG", "OPV", "Hepatitis B", "Pentavalent", "Rotavirus", "PCV", "IPV", "Measles / MR", "DPT Booster", "Other Vaccine"].map((v) => <option key={v}>{v}</option>)}
              </select>
            </label>
            {field("Batch number", batch.batch_number, (v) => setBatchField("batch_number", v), { required: true })}
            {field("Quantity received", batch.quantity_received, (v) => setBatchField("quantity_received", v), { type: "number", min: 1, step: 1, required: true })}
            {field("Quantity used", batch.quantity_used, (v) => setBatchField("quantity_used", v), { type: "number", min: 0, step: 1 })}
            {field("Expiry date", batch.expiry_date, (v) => setBatchField("expiry_date", v), { type: "date", required: true })}
            {field("Manufacturer", batch.manufacturer, (v) => setBatchField("manufacturer", v))}
            {field("Storage location", batch.storage_location, (v) => setBatchField("storage_location", v))}
            {field("State", batch.state, (v) => setBatchField("state", v), { required: true })}
            {field("District", batch.district, (v) => setBatchField("district", v), { required: true })}
            {field("Assigned area", batch.assigned_area, (v) => setBatchField("assigned_area", v), { required: true })}
            <label style={{ ...styles.field, gridColumn: "1 / -1" }}>
              <span style={styles.label}>Notes</span>
              <textarea style={{ ...styles.input, minHeight: 70 }} value={batch.notes} onChange={(e) => setBatchField("notes", e.target.value)} />
            </label>
          </div>
          <button type="submit" style={{ ...styles.button, marginTop: 14 }} disabled={saving}>
            {saving ? "Saving..." : "Add batch"}
          </button>
        </form>
      </section>

      <section style={{ ...styles.card, marginBottom: 22 }}>
        <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Transfer stock between areas</h2>
        <p style={{ ...styles.muted, marginTop: 0 }}>Transfers preserve the original vaccine and batch details. The source and destination are both recorded in the audit history.</p>
        <form onSubmit={submitTransfer}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
            <label style={styles.field}>
              <span style={styles.label}>Source batch</span>
              <select style={styles.input} required value={transfer.source_vaccine_id} onChange={(e) => setTransferField("source_vaccine_id", e.target.value)}>
                <option value="">Select source batch</option>
                {records.filter((item) => availableFor(item) > 0 && expiryState(item) !== "Expired").map((item) => {
                  const id = item.vaccine_id || item._id;
                  return <option key={id} value={id}>{item.vaccine_name} · {item.batch_number} · {item.assigned_area}, {item.district} · {availableFor(item)} available</option>;
                })}
              </select>
            </label>
            {field("Quantity to transfer", transfer.quantity, (v) => setTransferField("quantity", v), { type: "number", min: 1, step: 1, required: true })}
            {field("Destination state", transfer.state, (v) => setTransferField("state", v), { required: true })}
            {field("Destination district", transfer.district, (v) => setTransferField("district", v), { required: true })}
            {field("Destination assigned area", transfer.assigned_area, (v) => setTransferField("assigned_area", v), { required: true })}
            {field("Destination storage location", transfer.storage_location, (v) => setTransferField("storage_location", v))}
          </div>
          <button type="submit" style={{ ...styles.button, marginTop: 14 }} disabled={saving || records.length === 0}>
            {saving ? "Transferring..." : "Transfer stock"}
          </button>
        </form>
      </section>

      <section style={styles.card}>
        <h2 style={{ margin: "0 0 14px", fontSize: 18 }}>Inventory batches</h2>
        {loading ? <p style={styles.muted}>Loading inventory…</p> : filteredRecords.length === 0 ? (
          <p style={styles.muted}>No inventory batches found for the selected filters.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {["Vaccine / Batch", "Area", "Received", "Used", "Transferred in", "Transferred out", "Available", "Expiry status", "Expiry", "Storage", "Stock adjustment", "Audit history"].map((heading) => <th key={heading} style={styles.th}>{heading}</th>)}
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((item) => {
                  const id = item.vaccine_id || item._id;
                  const received = Number(item.quantity_received || 0);
                  const used = Number(item.quantity_used || 0);
                  const transferredIn = Number(item.quantity_transferred_in || 0);
                  const transferredOut = Number(item.quantity_transferred_out || 0);
                  const expired = expiryState(item) === "Expired";
                  const draft = adjustments[id] || { received: "", used: "" };
                  const audit = Array.isArray(item.audit_log) ? [...item.audit_log].reverse() : [];
                  return (
                    <tr key={id}>
                      <td style={styles.td}>
                        <strong>{item.vaccine_name || "Unnamed vaccine"}</strong>
                        <div style={styles.muted}>{item.batch_number || id}</div>
                      </td>
                      <td style={styles.td}>
                        {item.assigned_area || "Area not recorded"}
                        <div style={styles.muted}>{[item.district, item.state].filter(Boolean).join(", ")}</div>
                      </td>
                      <td style={styles.td}>{received}</td>
                      <td style={styles.td}>{used}</td>
                      <td style={styles.td}>{transferredIn}</td>
                      <td style={styles.td}>{transferredOut}</td>
                      <td style={styles.td}><strong>{availableFor(item)}</strong></td>
                      <td style={styles.td}>
                        <strong style={{ color: expired ? "#b91c1c" : expiryState(item) === "Expiring soon" ? "#b45309" : "#166534" }}>{expiryState(item)}</strong>
                        {Number(item.quantity_received || 0) + transferredIn > 0 && availableFor(item) <= threshold && !expired && <div style={{ color: "#b45309", marginTop: 3 }}>Low stock</div>}
                      </td>
                      <td style={styles.td}>{item.expiry_date || "—"}</td>
                      <td style={styles.td}>{item.storage_location || "—"}</td>
                      <td style={{ ...styles.td, minWidth: 180 }}>
                        <div style={{ display: "grid", gap: 6 }}>
                          <input style={styles.input} type="number" min="1" step="1" placeholder="Received qty" value={draft.received} onChange={(e) => setAdjustment(id, "received", e.target.value)} disabled={expired} />
                          <button style={styles.secondary} disabled={saving || expired} onClick={() => adjustBatch(item, "received")}>Record receipt</button>
                          <input style={styles.input} type="number" min="1" step="1" placeholder="Used qty" value={draft.used} onChange={(e) => setAdjustment(id, "used", e.target.value)} disabled={expired} />
                          <button style={styles.secondary} disabled={saving || expired} onClick={() => adjustBatch(item, "used")}>Record usage</button>
                          {expired && <span style={{ color: "#b91c1c", fontSize: 12 }}>Stock adjustments blocked: batch expired. Create a new batch for new stock.</span>}
                        </div>
                      </td>
                      <td style={{ ...styles.td, minWidth: 220 }}>
                        {audit.length === 0 ? <span style={styles.muted}>No transaction history</span> : (
                          <details>
                            <summary style={{ cursor: "pointer", color: "#1d4ed8" }}>{audit.length} transaction(s)</summary>
                            <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
                              {audit.map((entry, index) => (
                                <div key={`${entry.timestamp || "event"}-${index}`} style={{ borderTop: "1px solid #e2e8f0", paddingTop: 7 }}>
                                  <strong>{{ stock_received: "Stock received", stock_used: "Stock used", transfer_out: "Transferred out", transfer_in: "Transferred in" }[entry.action] || entry.action}</strong>
                                  <div>{entry.quantity} units</div>
                                  <div style={styles.muted}>{entry.actor_name || entry.actor_asha_id || "Unknown actor"}</div>
                                  <div style={styles.muted}>{entry.timestamp ? new Date(entry.timestamp).toLocaleString() : "Time not recorded"}</div>
                                </div>
                              ))}
                            </div>
                          </details>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
