
import { Routes, Route, Navigate } from "react-router-dom";
import { ToastProvider } from "./context/ToastContext";
import { useAuth } from "./context/AuthContext";

import PublicLayout from "./layouts/PublicLayout";
import AppLayout from "./layouts/AppLayout";

import Landing from "./pages/public/Landing";
import ForAsha from "./pages/public/ForAsha";
import About from "./pages/public/About";
import Login from "./pages/Login";

import Dashboard from "./pages/app/Dashboard";
import AddChild from "./pages/app/AddChild";
import PriorityList from "./pages/app/PriorityList";
import Children from "./pages/app/Children";
import ChildDetails from "./pages/app/ChildDetails";
import Tasks from "./pages/app/Tasks";
import Analytics from "./pages/app/Analytics";
import ChatbotPage from "./pages/app/ChatbotPage";
import VaccineEntry from "./pages/app/VaccineEntry";
import Profile from "./pages/app/Profile";
import Settings from "./pages/app/Settings";
import UserManual from "./pages/app/UserManual";

import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminInventory from "./pages/admin/AdminInventory";

function RequireAuth({ children, role }) {
  const { asha, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-ink-500">
        Checking your session...
      </div>
    );
  }

  if (!asha) {
    return <Navigate to="/login" replace />;
  }

  if (role && asha.role !== role) {
    return (
      <Navigate
        to={asha.role === "admin" ? "/admin" : "/app/dashboard"}
        replace
      />
    );
  }

  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        {/* Public pages */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/for-asha" element={<ForAsha />} />
          <Route path="/about" element={<About />} />
        </Route>

        {/* Login */}
        <Route path="/login" element={<Login />} />

        {/* Admin dashboard */}
        <Route
          path="/admin"
          element={
            <RequireAuth role="admin">
              <AdminDashboard />
            </RequireAuth>
          }
        />

        {/* Admin inventory management */}
        <Route
          path="/admin/inventory"
          element={
            <RequireAuth role="admin">
              <AdminInventory />
            </RequireAuth>
          }
        />

        {/* ASHA application */}
        <Route
          path="/app"
          element={
            <RequireAuth role="asha">
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="children/new" element={<AddChild />} />
          <Route path="priority" element={<PriorityList />} />
          <Route path="children" element={<Children />} />
          <Route path="children/:childId" element={<ChildDetails />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="vaccines" element={<VaccineEntry />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="chatbot" element={<ChatbotPage />} />
          <Route path="manual" element={<UserManual />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ToastProvider>
  );
}
