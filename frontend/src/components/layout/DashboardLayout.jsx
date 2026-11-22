import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  BadgeCheck,
  Calendar,
  CalendarClock,
  ClipboardList,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareHeart,
  NotebookPen,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { checkBackendHealth } from "../../api/client.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { Badge } from "../ui/Badge.jsx";
import { DemoDataBanner } from "../ui/StateFeedback.jsx";

const NAV_BY_ROLE = {
  PATIENT: [
    { to: "/patient/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/patient/triage/new", label: "New Triage", icon: Activity },
    { to: "/patient/triage/chat", label: "Triage Chat", icon: MessageSquareHeart },
    { to: "/patient/triage/results", label: "Triage Results", icon: ClipboardList },
    { to: "/patient/doctors", label: "Find Doctors", icon: Search },
    { to: "/patient/appointments", label: "My Appointments", icon: Calendar },
    { to: "/patient/reports", label: "Medical Reports", icon: FileText },
    { to: "/patient/profile", label: "Profile", icon: UserCircle },
    { to: "/patient/settings", label: "Settings", icon: Settings },
  ],
  DOCTOR: [
    { to: "/doctor/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/doctor/appointments", label: "Appointments", icon: Calendar },
    { to: "/doctor/patients/tri-101", label: "Patient Summary", icon: ClipboardList },
    { to: "/doctor/availability", label: "Availability", icon: CalendarClock },
    { to: "/doctor/notes", label: "Consultation Notes", icon: NotebookPen },
    { to: "/doctor/profile", label: "Doctor Profile", icon: UserCircle },
  ],
  ADMIN: [
    { to: "/admin/dashboard", label: "Admin Dashboard", icon: LayoutDashboard },
    { to: "/admin/users", label: "User Management", icon: Users },
    { to: "/admin/doctors", label: "Doctor Verification", icon: ShieldCheck },
    { to: "/admin/appointments", label: "Appointments", icon: Calendar },
    { to: "/admin/specializations", label: "Specializations", icon: Stethoscope },
  ],
};

export default function DashboardLayout() {
  const { user, role, isPreviewMode, loginAsPreviewRole, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState(null);

  useEffect(() => {
    let active = true;
    checkBackendHealth()
      .then(() => active && setApiOnline(true))
      .catch(() => active && setApiOnline(false));
    return () => {
      active = false;
    };
  }, []);

  const navItems = NAV_BY_ROLE[role] || [];

  const handleSwitchRole = (nextRole) => {
    loginAsPreviewRole(nextRole);
    setSidebarOpen(false);
    navigate(`/${nextRole.toLowerCase()}/dashboard`);
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
            <HeartPulse className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Smart Health</p>
            <p className="text-[11px] font-medium text-teal-700">{role} Portal</p>
          </div>
        </div>
        <button
          type="button"
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive
                  ? "bg-teal-50 text-teal-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-3">
        {isPreviewMode ? (
          <>
            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Phase 1 Role Preview
            </p>
            <div className="grid grid-cols-3 gap-1">
              {["PATIENT", "DOCTOR", "ADMIN"].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleSwitchRole(r)}
                  className={`rounded-md px-1.5 py-1 text-[11px] font-semibold transition ${
                    role === r
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {r.slice(0, 3)}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="mb-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs">
            <p className="truncate font-semibold text-slate-800">{user?.name}</p>
            <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-64 max-w-[80vw] shrink-0 shadow-xl">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold text-slate-800">
              Welcome, {user?.name || "User"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge tone={apiOnline === true ? "emerald" : apiOnline === false ? "amber" : "slate"}>
              API: {apiOnline === true ? "Connected" : apiOnline === false ? "Offline" : "Checking"}
            </Badge>
            {!isPreviewMode && user?.emailVerified && user?.phoneVerified && (
              <Badge tone="sky">
                <BadgeCheck className="h-3 w-3" />
                Verified
              </Badge>
            )}
            <Badge tone="teal">{role}</Badge>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {isPreviewMode && <DemoDataBanner />}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
