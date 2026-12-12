import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "../components/Logo";

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(identifier, password);
      navigate("/app/dashboard");
    } catch (err) {
      setError(err?.response?.data?.detail || "Invalid phone/email or password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-5 py-12">
      <Link to="/" className="mb-8"><Logo size={36} /></Link>
      <div className="w-full max-w-sm rounded-xl2 border border-surface-border bg-white shadow-card p-7">
        <h1 className="font-display font-bold text-xl text-ink-900 mb-1">ASHA Login</h1>
        <p className="text-sm text-ink-500 mb-6">Sign in to see today's priority follow-ups.</p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="text-sm font-medium text-ink-700 mb-1.5 block">Phone or Email</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="9876543210"
              className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm focus:border-brand-500 outline-none"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-ink-700 mb-1.5 block">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full border border-surface-border rounded-lg px-3.5 py-2.5 text-sm focus:border-brand-500 outline-none"
            />
          </div>

          {error && <p className="text-sm text-risk-high">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-semibold py-2.5 rounded-lg transition-colors mt-1"
          >
            {loading ? "Signing in..." : "Login"}
          </button>
        <button
         type="button"
         onClick={() => navigate("/app/dashboard")}
         className="border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 font-semibold py-2.5 rounded-lg transition-colors"
        >
         Continue in Demo Mode
        </button>


          <button type="button" className="text-sm text-ink-500 hover:text-brand-600 text-center">
            Forgot password?
          </button>
        </form>
      </div>
    </div>
  );
}
