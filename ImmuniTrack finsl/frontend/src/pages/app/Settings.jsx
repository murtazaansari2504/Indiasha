import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

function SettingRow({ label, description, control }) {
  return (
    <div className="flex items-center justify-between py-4 border-b border-surface-border last:border-0 gap-4">
      <div>
        <p className="text-sm font-medium text-ink-900">{label}</p>
        {description && <p className="text-xs text-ink-500 mt-0.5">{description}</p>}
      </div>
      {control}
    </div>
  );
}

function Toggle({ checked, onChange }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`w-10 h-6 rounded-full transition-colors relative flex-shrink-0 ${checked ? "bg-brand-600" : "bg-surface-border"}`}
    >
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${checked ? "translate-x-4.5 left-0.5" : "left-0.5"}`} />
    </button>
  );
}

export default function Settings() {
  const [notifications, setNotifications] = useState(true);
  const [language, setLanguage] = useState("English");
  const { logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex flex-col gap-6 max-w-xl pb-10">
      <div>
        <h1 className="font-display font-bold text-2xl text-ink-900">Settings</h1>
        <p className="text-ink-500 text-sm mt-1">Manage your account preferences.</p>
      </div>

      <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
        <h3 className="font-display font-semibold text-ink-900 mb-2">Account</h3>
        <SettingRow
          label="Change Password"
          description="Update your login password"
          control={<button className="text-sm font-medium text-brand-600">Change</button>}
        />
        <SettingRow
          label="Notification Preferences"
          description="Get reminders for high-risk follow-ups"
          control={<Toggle checked={notifications} onChange={setNotifications} />}
        />
        <SettingRow
          label="Language"
          description="Choose your preferred app language"
          control={
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="border border-surface-border rounded-lg px-3 py-1.5 text-sm">
              <option>English</option>
              <option>हिन्दी</option>
              <option>मराठी</option>
            </select>
          }
        />
      </div>

      <button
        onClick={() => { logout(); navigate("/login"); }}
        className="flex items-center justify-center gap-2 border border-risk-high/30 bg-risk-highBg text-risk-high font-semibold py-3 rounded-lg hover:bg-risk-highBg/70 transition-colors"
      >
        <LogOut size={16} /> Logout
      </button>
    </div>
  );
}
