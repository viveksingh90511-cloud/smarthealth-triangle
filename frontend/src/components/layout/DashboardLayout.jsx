import React, { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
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
  ],
};

function getInitials(name) {
  return String(name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join("");
}

export default function DashboardLayout() {
  const { user, role, isPreviewMode, loginAsPreviewRole, logout } = useAuth();
  const navigate = useNavigate();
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

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#102A43] text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-white shadow-sm">
            <HeartPulse className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-extrabold text-white">Smart Health</p>
            <p className="text-[11px] font-semibold tracking-wide text-teal-300">{role} Portal</p>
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

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${isActive
                ? "bg-gradient-to-r from-[#0D9488] to-[#2563EB]/90 text-white shadow-sm"
                : "text-slate-300 hover:bg-white/8 hover:text-white"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        {isPreviewMode ? (
          <div className="mb-3">
            <p className="mb-2 px-1 text-[10px] font-bold uppercase tracking-wider text-sky-300">
              Phase 1 Role Preview
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {["PATIENT", "DOCTOR", "ADMIN"].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleSwitchRole(r)}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${role === r
                      ? "bg-[#0D9488] text-white shadow-xs"
                      : "bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white"
                    }`}
                >
                  {r.slice(0, 3)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mb-3 flex items-center gap-2.5 rounded-xl bg-white/8 px-3 py-2.5 text-xs">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0D9488] text-xs font-bold text-white">
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-white">{user?.name}</p>
              <p className="truncate text-[11px] text-slate-300">{user?.email}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/12 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F8FC] text-[#172B4D]">
      <aside className="hidden w-68 shrink-0 shadow-lg lg:block">{sidebarContent}</aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-68 max-w-[82vw] shrink-0 shadow-2xl">{sidebarContent}</div>
          <div
            className="flex-1 bg-[#102A43]/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl p-2 text-[#64748B] transition hover:bg-[#F5F8FC] hover:text-[#102A43] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="hidden h-8 w-8 items-center justify-center rounded-full bg-[#E0F2FE] text-xs font-bold text-[#2563EB] sm:flex">
                {getInitials(user?.name)}
              </div>
              <span className="text-sm font-bold text-[#102A43]">
                Welcome, {user?.name || "User"}
              </span>
            </div>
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
                className="relative rounded-xl border border-slate-200 bg-white p-2 text-[#64748B] transition hover:bg-[#F5F8FC] hover:text-[#102A43]"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#0D9488]" />
              </button>

              {notifOpen && (
                <div className="animate-fade-in-up absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl sm:w-80">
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
                        className="w-full rounded-xl p-2.5 text-left transition hover:bg-[#F5F8FC]"
                      >
                        <p className="text-xs font-semibold text-[#102A43]">{n.title}</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B]">{n.detail}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Badge tone={apiOnline === true ? "emerald" : apiOnline === false ? "amber" : "slate"}>
              <span
                className={`h-1.5 w-1.5 rounded-full ${apiOnline === true
                    ? "bg-[#16A34A]"
                    : apiOnline === false
                      ? "bg-[#F59E0B]"
                      : "bg-slate-400"
                  }`}
              />
              API: {apiOnline === true ? "Connected" : apiOnline === false ? "Offline" : "Checking"}
            </Badge>
            {!isPreviewMode && user?.emailVerified && user?.phoneVerified && (
              <Badge tone="sky" className="hidden sm:inline-flex">
                <BadgeCheck className="h-3 w-3" />
                Verified
              </Badge>
            )}
            <Badge tone="teal" className="hidden md:inline-flex">{role}</Badge>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8 animate-fade-in-up">
          {isPreviewMode && <DemoDataBanner />}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
