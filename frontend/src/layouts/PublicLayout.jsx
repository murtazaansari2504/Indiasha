import { useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import Logo from "../components/Logo";

const LINKS = [
  { label: "Home", to: "/" },
  { label: "How It Works", to: "/#how-it-works" },
  { label: "For ASHA", to: "/for-asha" },
  { label: "About", to: "/about" },
];

export default function PublicLayout() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <header className="sticky top-0 z-40 bg-surface/90 backdrop-blur border-b border-surface-border">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link to="/"><Logo /></Link>
          <nav className="hidden md:flex items-center gap-8">
            {LINKS.map((l) => (
              <a key={l.label} href={l.to} className="text-sm font-medium text-ink-700 hover:text-brand-600 transition-colors">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={() => navigate("/login")}
              className="text-sm font-semibold text-ink-700 hover:text-brand-600"
            >
              Login
            </button>
            <button
              onClick={() => navigate("/login")}
              className="text-sm font-semibold bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg transition-colors"
            >
              Get Started
            </button>
          </div>
          <button className="md:hidden text-ink-700" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        {open && (
          <div className="md:hidden border-t border-surface-border px-5 py-4 flex flex-col gap-4 bg-surface">
            {LINKS.map((l) => (
              <a key={l.label} href={l.to} onClick={() => setOpen(false)} className="text-sm font-medium text-ink-700">
                {l.label}
              </a>
            ))}
            <button
              onClick={() => navigate("/login")}
              className="text-sm font-semibold bg-brand-600 text-white px-4 py-2.5 rounded-lg text-center"
            >
              Login
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-surface-border py-10">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size={26} />
          <p className="text-xs text-ink-500">© 2026 INDIAsha. Built for ASHA workers, in the field.</p>
        </div>
      </footer>
    </div>
  );
}
