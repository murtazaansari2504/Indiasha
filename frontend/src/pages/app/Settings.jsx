
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../api";

function SettingRow({ label, description, control }) {
  return (
    <div className="flex items-center justify-between py-4 border-b border-surface-border last:border-0 gap-4">
      <div>
        <p className="text-sm font-medium text-ink-900">{label}</p>
        {description && (
          <p className="text-xs text-ink-500 mt-0.5">{description}</p>
        )}
      </div>
      {control}
    </div>
  );
}

function Toggle({ checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      aria-label="Toggle notifications"
      aria-pressed={checked}
      className={`w-10 h-6 rounded-full transition-colors relative flex-shrink-0 ${
        checked ? "bg-brand-600" : "bg-surface-border"
      }`}
    >
      <span
        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
          checked ? "translate-x-4.5 left-0.5" : "left-0.5"
        }`}
      />
    </button>
  );
}

export default function Settings() {
  const [notifications, setNotifications] = useState(true);
  const [language, setLanguage] = useState("English");

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const { logout } = useAuth();
  const navigate = useNavigate();

  const resetPasswordForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setErrorMessage("");
    setSuccessMessage("");
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMessage("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage("New password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage("New password and confirmation do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setErrorMessage("Your new password must be different.");
      return;
    }

    try {
      setSubmitting(true);

      const response = await authApi.changePassword(
        currentPassword,
        newPassword
      );

      setSuccessMessage(
        response?.message || "Password changed successfully."
      );

      resetPasswordForm();
      setShowPasswordForm(false);
    } catch (error) {
      const detail = error?.response?.data?.detail;

      setErrorMessage(
        typeof detail === "string"
          ? detail
          : "Unable to change password. Please check your current password and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-xl pb-10">
      <div>
        <h1 className="font-display font-bold text-2xl text-ink-900">
          Settings
        </h1>
        <p className="text-ink-500 text-sm mt-1">
          Manage your account preferences.
        </p>
      </div>

      <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
        <h3 className="font-display font-semibold text-ink-900 mb-2">
          Account
        </h3>

        <SettingRow
          label="Change Password"
          description="Update your login password"
          control={
            <button
              type="button"
              onClick={() => {
                setShowPasswordForm(!showPasswordForm);
                setErrorMessage("");
                setSuccessMessage("");
              }}
              className="text-sm font-medium text-brand-600 hover:underline"
            >
              {showPasswordForm ? "Cancel" : "Change"}
            </button>
          }
        />

        {successMessage && (
          <div className="mt-4 rounded-lg bg-green-50 border border-green-200 p-3 text-sm text-green-700">
            {successMessage}
          </div>
        )}

        {showPasswordForm && (
          <form
            onSubmit={handlePasswordChange}
            className="mt-4 p-4 rounded-lg border border-surface-border bg-surface-bg flex flex-col gap-4"
          >
            <div>
              <label className="block text-sm font-medium text-ink-900 mb-1">
                Current Password
              </label>
              <input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full border border-surface-border rounded-lg px-3 py-2 text-sm"
                placeholder="Enter current password"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-ink-900 mb-1">
                New Password
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full border border-surface-border rounded-lg px-3 py-2 text-sm"
                placeholder="At least 8 characters"
                minLength={8}
                maxLength={128}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-ink-900 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full border border-surface-border rounded-lg px-3 py-2 text-sm"
                placeholder="Re-enter new password"
                minLength={8}
                maxLength={128}
                required
              />
            </div>

            {errorMessage && (
              <p className="text-sm text-red-600">{errorMessage}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-brand-600 text-white font-semibold py-2.5 rounded-lg hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Updating..." : "Update Password"}
            </button>
          </form>
        )}

        <SettingRow
          label="Notification Preferences"
          description="Get reminders for high-risk follow-ups"
          control={
            <Toggle
              checked={notifications}
              onChange={setNotifications}
            />
          }
        />

        <SettingRow
          label="Language"
          description="Choose your preferred app language"
          control={
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="border border-surface-border rounded-lg px-3 py-1.5 text-sm"
            >
              <option>English</option>
              <option>à¤¹à¤¿à¤¨à¥à¤¦à¥€</option>
              <option>à¤®à¤°à¤¾à¤ à¥€</option>
            </select>
          }
        />
      </div>

      <button
        onClick={() => {
          logout();
          navigate("/login");
        }}
        className="flex items-center justify-center gap-2 border border-risk-high/30 bg-risk-highBg text-risk-high font-semibold py-3 rounded-lg hover:bg-risk-highBg/70 transition-colors"
      >
        <LogOut size={16} /> Logout
      </button>
    </div>
  );
}
