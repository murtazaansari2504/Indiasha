import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { childrenApi } from "../../api";
import PredictionCard from "../../components/PredictionCard";
import { useToast } from "../../context/ToastContext";

const initialForm = {
  name: "",
  age: "",
  sex: "Male",
  parent_name: "",
  phone: "",
  state: "Maharashtra",
  district: "Pune",
  area_type: "Urban",
  mother_education_years: "",
  anc_4_plus: "No",
  birth_location: "Hospital",
  nearest_hospital_distance: "",
  previous_doses: "",
  previous_late_doses: "0",
  previous_missed_doses: "0",
  total_vaccine_doses: "12",
  due_date: "",
};

function Section({ title, children }) {
  return (
    <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
      <h3 className="font-display font-bold text-ink-900 mb-4">{title}</h3>
      <div className="grid sm:grid-cols-2 gap-4">{children}</div>
    </div>
  );
}

function Field({ label, children, full }) {
  return (
    <div className={full ? "sm:col-span-2" : ""}>
      <label className="text-sm font-medium text-ink-700 mb-1.5 block">
        {label}
      </label>
      {children}
    </div>
  );
}

const inputCls =
  "w-full border border-brand-500 rounded-lg px-3.5 py-2.5 text-sm focus:border-brand-600 focus:ring-1 focus:ring-brand-500 outline-none bg-white";

function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-lg border border-brand-500 p-1 bg-surface w-full">
      {options.map((opt) => (
        <button
          type="button"
          key={opt}
          onClick={() => onChange(opt)}
          className={`flex-1 text-sm font-medium py-1.5 rounded-md transition-colors ${
            value === opt
              ? "bg-brand-600 text-white shadow-soft"
              : "text-ink-500 hover:text-brand-600"
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export default function AddChild() {
  const [form, setForm] = useState(initialForm);
  const [step, setStep] = useState("form");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const { notify } = useToast();

  const set = (key) => (e) =>
    setForm((f) => ({
      ...f,
      [key]: e.target?.value ?? e,
    }));

  const currentDose =
    form.previous_doses !== ""
      ? Math.min(
          Number(form.previous_doses) + 1,
          Number(form.total_vaccine_doses) || 12
        )
      : "—";

  const remaining =
    form.previous_doses !== ""
      ? Math.max(
          (Number(form.total_vaccine_doses) || 12) -
            Number(form.previous_doses),
          0
        )
      : "—";

  const submit = async (asDraft = false) => {
    setError("");

    if (!form.due_date) {
      setError("Please select the next vaccine due date.");
      return;
    }

    const payload = {
      ...form,
      age: Number(form.age),
      mother_education_years: Number(form.mother_education_years),
      nearest_hospital_distance: Number(form.nearest_hospital_distance),
      previous_doses: Number(form.previous_doses || 0),
      previous_late_doses: Number(form.previous_late_doses || 0),
      previous_missed_doses: Number(form.previous_missed_doses || 0),
      total_vaccine_doses: Number(form.total_vaccine_doses || 12),
      status: asDraft ? "draft" : "active",
    };

    if (asDraft) {
      try {
        await childrenApi.create(payload);
        notify("Draft saved.");
        navigate("/app/children");
      } catch (err) {
        setError(
          err?.response?.data?.detail?.[0]?.msg ||
            err?.response?.data?.detail ||
            "Could not save draft. Check the form."
        );
      }
      return;
    }

    setStep("loading");

    try {
      const data = await childrenApi.create(payload);
      setResult(data);
      setStep("result");
    } catch (err) {
      setError(
        err?.response?.data?.detail?.[0]?.msg ||
          err?.response?.data?.detail ||
          "Something went wrong. Please check the form and try again."
      );
      setStep("form");
    }
  };

  if (step === "loading") {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-10 h-10 rounded-full border-[3px] border-brand-100 border-t-brand-600 animate-spin" />
        <p className="text-ink-700 font-medium">Analyzing immunisation risk...</p>
      </div>
    );
  }

  if (step === "result" && result) {
    return (
      <PredictionCard
        name={result.name}
        childId={result.child_id}
        prediction={result.prediction}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div>
        <h1 className="font-display font-bold text-2xl text-ink-900">
          Add New Child
        </h1>
        <p className="text-ink-500 text-sm mt-1">
          Enter the details below — INDIAsha will calculate the dropout risk
          automatically.
        </p>
      </div>

      {/* CHILD INFORMATION */}
      <Section title="Child Information">
        <Field label="Child Name">
          <input
            className={inputCls}
            value={form.name}
            onChange={set("name")}
            placeholder="e.g. Aarav Sharma"
            required
          />
        </Field>

        <Field label="Age (months)">
          <input
            type="number"
            min="0"
            max="60"
            className={inputCls}
            value={form.age}
            onChange={set("age")}
            placeholder="e.g. 12"
            required
          />
        </Field>

        <Field label="Sex" full>
          <Segmented
            options={["Male", "Female"]}
            value={form.sex}
            onChange={(v) => set("sex")(v)}
          />
        </Field>
      </Section>

      {/* PARENT / GUARDIAN */}
      <Section title="Parent / Guardian">
        <Field label="Parent or Guardian Name">
          <input
            className={inputCls}
            value={form.parent_name}
            onChange={set("parent_name")}
            placeholder="e.g. Sunita Sharma"
            required
          />
        </Field>

        <Field label="Phone Number">
          <input
            className={inputCls}
            value={form.phone}
            onChange={set("phone")}
            placeholder="e.g. 9876543210"
            required
          />
        </Field>
      </Section>

      {/* LOCATION */}
      <Section title="Location">
        <Field label="State">
          <input
            className={inputCls}
            value={form.state}
            onChange={set("state")}
            required
          />
        </Field>

        <Field label="District">
          <input
            className={inputCls}
            value={form.district}
            onChange={set("district")}
            required
          />
        </Field>

        <Field label="Area Type" full>
          <Segmented
            options={["Urban", "Rural"]}
            value={form.area_type}
            onChange={(v) => set("area_type")(v)}
          />
        </Field>
      </Section>

      {/* MATERNAL & BIRTH INFORMATION */}
      <Section title="Maternal & Birth Information">
        <Field label="Mother's Education (years)">
          <input
            type="number"
            min="0"
            max="25"
            className={inputCls}
            value={form.mother_education_years}
            onChange={set("mother_education_years")}
            placeholder="e.g. 10"
            required
          />
        </Field>

        <Field label="Nearest Hospital Distance (km)">
          <input
            type="number"
            step="0.1"
            min="0"
            className={inputCls}
            value={form.nearest_hospital_distance}
            onChange={set("nearest_hospital_distance")}
            placeholder="e.g. 2.5"
            required
          />
        </Field>

        <Field label="ANC 4+ Visits">
          <Segmented
            options={["Yes", "No"]}
            value={form.anc_4_plus}
            onChange={(v) => set("anc_4_plus")(v)}
          />
        </Field>

        <Field label="Birth Location">
          <Segmented
            options={["Hospital", "Home"]}
            value={form.birth_location}
            onChange={(v) => set("birth_location")(v)}
          />
        </Field>
      </Section>

      {/* IMMUNISATION HISTORY */}
      <Section title="Immunisation History">
        <Field label="Previous Doses Received">
          <input
            type="number"
            min="0"
            max="12"
            className={inputCls}
            value={form.previous_doses}
            onChange={set("previous_doses")}
            placeholder="e.g. 2"
            required
          />
        </Field>

        <Field label="Total Vaccine Doses">
          <input
            type="number"
            min="1"
            className={inputCls}
            value={form.total_vaccine_doses}
            onChange={set("total_vaccine_doses")}
          />
        </Field>

        <Field label="Previous Late Doses">
          <input
            type="number"
            min="0"
            className={inputCls}
            value={form.previous_late_doses}
            onChange={set("previous_late_doses")}
          />
        </Field>

        <Field label="Previous Missed Doses">
          <input
            type="number"
            min="0"
            className={inputCls}
            value={form.previous_missed_doses}
            onChange={set("previous_missed_doses")}
          />
        </Field>

        {/* NEXT VACCINE DUE DATE */}
        <Field label="Next Vaccine Due Date" full>
          <input
            type="date"
            className={inputCls}
            value={form.due_date}
            onChange={set("due_date")}
            required
          />
        </Field>

        <div className="sm:col-span-2 grid grid-cols-2 gap-4 pt-2 border-t border-surface-border mt-1">
          <div>
            <p className="text-xs text-ink-500">Current Dose Number</p>
            <p className="font-display font-semibold text-ink-900">
              {currentDose}
            </p>
          </div>

          <div>
            <p className="text-xs text-ink-500">Vaccines Remaining</p>
            <p className="font-display font-semibold text-ink-900">
              {remaining}
            </p>
          </div>
        </div>
      </Section>

      {error && <p className="text-sm text-risk-high">{error}</p>}

      <div className="flex flex-col sm:flex-row gap-3 pb-8">
        <button
          onClick={() => submit(false)}
          className="flex-1 bg-brand-600 hover:bg-brand-700 text-white font-semibold py-3 rounded-lg transition-colors cursor-pointer"
        >
          Register Child & Predict Risk
        </button>

        <button
          onClick={() => submit(true)}
          className="border border-surface-border hover:bg-white text-ink-700 font-semibold py-3 px-6 rounded-lg transition-colors cursor-pointer"
        >
          Save as Draft
        </button>
      </div>
    </div>
  );
}