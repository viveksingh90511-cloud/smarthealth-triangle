import React, { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  BadgeCheck,
  Bell,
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
  Plus,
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
import DashboardBackdrop from "../motion/DashboardBackdrop.jsx";
import NavbarProfileMenu from "../profile/NavbarProfileMenu.jsx";
import UserAvatar from "../profile/UserAvatar.jsx";
import { Badge } from "../ui/Badge.jsx";
import Button from "../ui/Button.jsx";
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
    { to: "/doctor/patients", label: "Patient Summary", icon: ClipboardList },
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
    { to: "/admin/profile", label: "Admin Profile", icon: UserCircle },
  ],
};

export default function DashboardLayout() {
  const { user, role, avatarUrl, isPreviewMode, loginAsPreviewRole, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState(null);
  const notifRef = useRef(null);

  useEffect(() => {
    let active = true;
    checkBackendHealth()
      .then(() => active && setApiOnline(true))
      .catch(() => active && setApiOnline(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!notifOpen) return undefined;
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [notifOpen]);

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

  const platformNotices = [
    {
      title: "Independent Safety Engine Active",
      detail: "Emergency red flags are screened on every message before clinical questions.",
      to: role === "PATIENT" ? "/patient/triage/chat" : null,
    },
    {
      title: "Informational AI Guidance Only",
      detail: "All ML condition scores are non-diagnostic and intended for doctor preparation.",
      to: role === "PATIENT" ? "/patient/triage/results" : null,
    },
    ...(role === "PATIENT"
      ? [
          {
            title: "Verify Uploaded OCR Reports",
            detail: "Review and confirm lab extracts in Medical Reports before sharing.",
            to: "/patient/reports",
          },
        ]
      : []),
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800 px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-white shadow-xs">
            <HeartPulse className="h-4 w-4" />
          </div>
          <div>
            <p className="font-[var(--font-display)] text-sm font-extrabold tracking-tight text-white">
              Smart Health
            </p>
            <p className="text-[11px] font-semibold tracking-wider text-cyan-300">{role} PORTAL</p>
          </div>
        </div>
        <button
          type="button"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 ${
                isActive
                  ? "bg-gradient-to-r from-[#2563EB] to-[#0D9488] text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Bottom User Card + Sign Out */}
      <div className="shrink-0 border-t border-slate-800 bg-slate-950/50 p-4">
        {isPreviewMode ? (
          <div className="mb-3">
            <p className="mb-2 px-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              Phase 1 Role Preview
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {["PATIENT", "DOCTOR", "ADMIN"].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleSwitchRole(r)}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition-colors ${
                    role === r
                      ? "bg-[#0D9488] text-white"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
                  }`}
                >
                  {r.slice(0, 3)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mb-3 flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-800/70 px-3 py-2.5 text-xs">
            <UserAvatar src={avatarUrl} name={user?.name} size="sm" ring />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-white">{user?.name}</p>
              <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-[#F4F7FC] text-[#172B4D]">
      <DashboardBackdrop role={role} pathname={location.pathname} fixed />

      {/* Locked Desktop Sidebar */}
      <aside className="relative z-20 hidden h-dvh w-68 shrink-0 overflow-hidden border-r border-slate-800 shadow-lg lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="safe-top safe-bottom h-full w-68 max-w-[82vw] shrink-0 border-r border-slate-800 bg-slate-900 shadow-2xl">
            {renderSidebarContent()}
          </div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Right Shell: Fixed Top Header + Isolated Scrollable Inner Canvas */}
      <div className="relative z-10 flex h-dvh min-w-0 flex-1 flex-col overflow-hidden">
        <header className="safe-top safe-x relative z-20 flex min-h-16 shrink-0 items-center justify-between overflow-visible border-b border-slate-200 bg-white px-3 text-[#102A43] shadow-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#102A43] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="max-w-[130px] truncate text-sm font-bold text-[#102A43] sm:max-w-xs md:max-w-none">
              Welcome, {user?.name || "User"}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {role === "PATIENT" && (
              <Button
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => navigate("/patient/triage/new")}
              >
                <Plus className="h-3.5 w-3.5" />
                Start Triage
              </Button>
            )}

            <div className="relative" ref={notifRef}>
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((p) => !p)}
                className="relative rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-[#102A43]"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#2563EB] ring-2 ring-white" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 z-50 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200 bg-white p-3 text-[#172B4D] shadow-xl sm:w-80">
                  <p className="px-2 pb-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Clinical &amp; Safety Reminders
                  </p>
                  <div className="space-y-1.5">
                    {platformNotices.map((n) => (
                      <button
                        key={n.title}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          if (n.to) navigate(n.to);
                        }}
                        className="w-full rounded-xl p-2.5 text-left transition-colors hover:bg-[#F4F7FC]"
                      >
                        <p className="text-xs font-semibold text-[#102A43]">{n.title}</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B]">
                          {n.detail}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Badge
              tone={apiOnline === true ? "emerald" : apiOnline === false ? "amber" : "slate"}
              className="hidden sm:inline-flex"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  apiOnline === true
                    ? "bg-[#16A34A]"
                    : apiOnline === false
                      ? "bg-[#F59E0B]"
                      : "bg-slate-400"
                }`}
              />
              API: {apiOnline === true ? "Connected" : apiOnline === false ? "Offline" : "Checking"}
            </Badge>
            {!isPreviewMode && user && (
              <Badge tone="sky" className="hidden sm:inline-flex">
                <BadgeCheck className="h-3 w-3" />
                Verified
              </Badge>
            )}
            <Badge tone="teal" className="hidden md:inline-flex">
              {role}
            </Badge>
            <NavbarProfileMenu />
          </div>
        </header>

        <main className="safe-bottom flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-3.5 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-7xl">
            {isPreviewMode && <DemoDataBanner />}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
