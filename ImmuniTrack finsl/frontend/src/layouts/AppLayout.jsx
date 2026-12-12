import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ListOrdered, Users, ClipboardList, BarChart3,
  UserCircle, Settings, LogOut, Menu, X, Plus, Bot, Syringe, BookOpen,
} from "lucide-react";
import Logo from "../components/Logo";
import ChatbotWidget from "../components/ChatbotWidget";
import { useAuth } from "../context/AuthContext";

const NAV = [
  { label: "Dashboard", to: "/app/dashboard", icon: LayoutDashboard },
  { label: "Priority List", to: "/app/priority", icon: ListOrdered },
  { label: "Children", to: "/app/children", icon: Users },
  { label: "Tasks", to: "/app/tasks", icon: ClipboardList },
  { label: "Vaccine Data", to: "/app/vaccines", icon: Syringe },
  { label: "Analytics", to: "/app/analytics", icon: BarChart3 },
  { label: "Abha AI", to: "/app/chatbot", icon: Bot },
  { label: "User Manual", to: "/app/manual", icon: BookOpen },
];

const NAV_BOTTOM = [
  { label: "Profile", to: "/app/profile", icon: UserCircle },
  { label: "Settings", to: "/app/settings", icon: Settings },
];

function NavItems({ onNavigate }) {
  return (
    <>
      <div className="flex flex-col gap-1">
        {NAV.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive ? "bg-brand-50 text-brand-700" : "text-ink-700 hover:bg-surface"
              }`
            }
          >
            <Icon size={18} /> {label}
          </NavLink>
        ))}
      </div>
      <div className="flex flex-col gap-1 mt-6 pt-6 border-t border-surface-border">
        {NAV_BOTTOM.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive ? "bg-brand-50 text-brand-700" : "text-ink-700 hover:bg-surface"
              }`
            }
          >
            <Icon size={18} /> {label}
          </NavLink>
        ))}
      </div>
    </>
  );
}

export default function AppLayout() {
  const [drawer, setDrawer] = useState(false);
  const { asha, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex bg-surface">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 border-r border-surface-border bg-white px-4 py-6 flex-shrink-0">
        <div className="px-2 mb-8"><Logo /></div>
        <NavItems />
        <div className="mt-auto pt-6 border-t border-surface-border flex items-center gap-3 px-2">
          <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-semibold text-sm">
            {asha?.name?.[0] || "A"}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-ink-900 truncate">{asha?.name || "ASHA Worker"}</div>
            <button onClick={handleLogout} className="text-xs text-ink-500 hover:text-risk-high flex items-center gap-1">
              <LogOut size={12} /> Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-900/40" onClick={() => setDrawer(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-72 bg-white px-4 py-6 flex flex-col">
            <div className="flex items-center justify-between mb-8 px-2">
              <Logo />
              <button onClick={() => setDrawer(false)}><X size={20} /></button>
            </div>
            <NavItems onNavigate={() => setDrawer(false)} />
            <div className="mt-auto pt-6 border-t border-surface-border flex items-center gap-3 px-2">
              <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-semibold text-sm">
                {asha?.name?.[0] || "A"}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-ink-900 truncate">{asha?.name || "ASHA Worker"}</div>
                <button onClick={handleLogout} className="text-xs text-ink-500 hover:text-risk-high flex items-center gap-1">
                  <LogOut size={12} /> Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile topbar */}
        <div className="lg:hidden sticky top-0 z-30 bg-white border-b border-surface-border h-14 flex items-center justify-between px-4">
          <button onClick={() => setDrawer(true)}><Menu size={22} className="text-ink-700" /></button>
          <Logo size={26} />
          <button
            onClick={() => navigate("/app/children/new")}
            className="w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center"
            aria-label="Add child"
          >
            <Plus size={16} />
          </button>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Floating AI Chatbot Widget */}
      <ChatbotWidget />
    </div>
  );
}
