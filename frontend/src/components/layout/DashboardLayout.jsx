import React, { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  BadgeCheck,
  Bell,
  Calendar,
  CalendarClock,
  ClipboardList,
  FileText,
  Film,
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
import CursorGlow4D from "../motion/CursorGlow4D.jsx";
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
  const [cinemaBg, setCinemaBg] = useState(() => {
    try {
      return localStorage.getItem("sht_cinema_bg") !== "false";
    } catch {
      return true;
    }
  });
  const notifRef = useRef(null);
  const isTest = import.meta.env.MODE === "test";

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

  const toggleCinemaBg = () => {
    setCinemaBg((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("sht_cinema_bg", String(next));
      } catch {
        // Ignore storage write failure
      }
      return next;
    });
  };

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

  const renderSidebarContent = (instanceKey) => (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#040916]/86 text-slate-200 backdrop-blur-2xl">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 h-48 w-48 rounded-full bg-[#4F46E5]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 -left-16 h-44 w-44 rounded-full bg-[#06B6D4]/15 blur-3xl"
      />

      <div className="relative flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-white shadow-[0_6px_16px_-4px_rgba(6,182,212,0.55)]">
            <HeartPulse className="h-4 w-4" />
          </div>
          <div>
            <p className="font-[var(--font-display)] text-sm font-extrabold text-white">
              Smart Health
            </p>
            <p className="text-[11px] font-semibold tracking-wide text-cyan-300">{role} Portal</p>
          </div>
        </div>
        <button
          type="button"
          className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="relative flex-1 space-y-1 overflow-y-auto px-3 py-5">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-200 ${
                isActive
                  ? "text-white"
                  : "text-slate-300 hover:translate-x-0.5 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId={isTest ? undefined : `sidebar-active-pill-${instanceKey}`}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#4F46E5] via-[#2563EB] to-[#06B6D4] shadow-[0_6px_18px_-4px_rgba(37,99,235,0.55)]"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span className="relative z-10 truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="relative shrink-0 border-t border-white/10 bg-black/25 p-4 backdrop-blur-sm">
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
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                    role === r
                      ? "bg-gradient-to-r from-[#0D9488] to-[#06B6D4] text-white shadow-xs"
                      : "bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white"
                  }`}
                >
                  {r.slice(0, 3)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mb-3 flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/8 px-3 py-2.5 text-xs">
            <UserAvatar src={avatarUrl} name={user?.name} size="sm" ring />
            <div className="min-w-0">
              <p className="truncate font-semibold text-white">{user?.name}</p>
              <p className="truncate text-[11px] text-slate-300">{user?.email}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/30 hover:bg-white/12 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex h-screen w-full overflow-hidden bg-[#040916] text-[#172B4D]">
      {/* Viewport-Locked Role & Route Specific 4D Smart Hospital Backdrop (zero scroll movement) */}
      <DashboardBackdrop role={role} pathname={location.pathname} enabled={cinemaBg} fixed />
      <CursorGlow4D />

      {/* Locked Desktop Sidebar */}
      <aside className="relative z-20 hidden h-screen w-68 shrink-0 overflow-hidden border-r border-white/10 shadow-2xl lg:block">
        {renderSidebarContent("desktop")}
      </aside>

      {/* Mobile Drawer Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="animate-fade-in h-full w-68 max-w-[82vw] shrink-0 border-r border-white/10 shadow-2xl">
            {renderSidebarContent("mobile")}
          </div>
          <div
            className="flex-1 bg-[#060D1E]/65 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Right Shell: Fixed Top Header + Isolated Scrollable Inner Canvas */}
      <div className="relative z-10 flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-20 flex h-16 shrink-0 items-center justify-between overflow-visible border-b border-white/10 bg-[#060E21]/82 px-4 text-white backdrop-blur-2xl shadow-[0_8px_28px_-10px_rgba(2,6,23,0.65)] sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl p-2 text-slate-300 transition hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-bold text-white">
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

            <button
              type="button"
              onClick={toggleCinemaBg}
              title={cinemaBg ? "Pause 3D hospital backdrop" : "Enable 3D hospital backdrop"}
              className={`hidden items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition md:inline-flex ${
                cinemaBg
                  ? "border-cyan-400/35 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
                  : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/12"
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              <span>3D BG</span>
            </button>

            <div className="relative" ref={notifRef}>
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((p) => !p)}
                className="relative rounded-xl border border-white/15 bg-white/10 p-2 text-slate-200 transition hover:border-cyan-400/40 hover:bg-white/15 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#06B6D4] ring-2 ring-[#060E21]" />
              </button>

              {notifOpen && (
                <div className="animate-slide-down absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-slate-200/90 bg-white/95 p-3 text-[#172B4D] shadow-[0_20px_50px_-12px_rgba(6,13,30,0.45)] backdrop-blur-xl sm:w-80">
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
                        className="w-full rounded-xl p-2.5 text-left transition hover:bg-[#F4F7FC]"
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

            <Badge tone={apiOnline === true ? "emerald" : apiOnline === false ? "amber" : "slate"}>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  apiOnline === true
                    ? "bg-[#16A34A] shadow-[0_0_6px_#16A34A]"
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

        <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-4 sm:p-6 lg:p-8">
          <div className="animate-fade-in-up mx-auto w-full max-w-7xl">
            {isPreviewMode && <DemoDataBanner />}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
