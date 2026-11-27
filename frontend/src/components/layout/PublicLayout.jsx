import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { HeartPulse, Menu, PhoneCall, ShieldCheck, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import NavbarProfileMenu from "../profile/NavbarProfileMenu.jsx";
import Button from "../ui/Button.jsx";

export default function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === "/";

  const dashboardPath =
    role === "DOCTOR"
      ? "/doctor/dashboard"
      : role === "ADMIN"
        ? "/admin/dashboard"
        : "/patient/dashboard";

  useEffect(() => {
    setMobileOpen(false);
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.hash]);

  return (
    <div className="flex min-h-dvh flex-col bg-[#F8FAFC] text-[#172B4D]">
      <header className="safe-top safe-x sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-xs backdrop-blur-sm">
        <div className="container-xl flex h-16 items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-[var(--font-display)] text-base font-extrabold tracking-tight text-[#102A43]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-white shadow-xs">
              <HeartPulse className="h-4 w-4" />
            </span>
            <span>Smart Health</span>
          </Link>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
            {[
              { to: "/", label: "Home", end: true },
              { to: "/features", label: "Features" },
              { to: "/workflow", label: "Workflow" },
              { to: "/about", label: "About" },
              ...(!isAuthenticated ? [{ to: "/login", label: "Sign In" }] : []),
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative py-1 text-xs font-semibold tracking-wide transition-colors ${
                    isActive ? "text-[#2563EB]" : "text-slate-600 hover:text-[#102A43]"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="absolute right-0 -bottom-1 left-0 h-[2px] rounded-full bg-[#2563EB]" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate(dashboardPath)}
                  className="hidden rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] md:inline-flex"
                >
                  Open {role} Portal
                </button>
                <NavbarProfileMenu compact />
              </>
            ) : (
              <button
                type="button"
                onClick={() => navigate("/register")}
                className="hidden rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] md:inline-flex"
              >
                Get Started
              </button>
            )}

            <button
              type="button"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-700 transition-colors hover:bg-slate-100 md:hidden"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="safe-bottom space-y-1.5 border-t border-slate-200 bg-white px-4 py-4 shadow-lg md:hidden">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-3 py-2 text-sm font-semibold text-[#102A43] hover:bg-slate-50"
            >
              Home
            </Link>
            <Link
              to="/features"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Features
            </Link>
            <Link
              to="/workflow"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Workflow
            </Link>
            <Link
              to="/about"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              About
            </Link>
            <div className="flex gap-2.5 pt-2">
              {isAuthenticated ? (
                <Button
                  size="sm"
                  variant="primary"
                  className="flex-1"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate(dashboardPath);
                  }}
                >
                  Open {role} Portal
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate("/login");
                    }}
                  >
                    Sign In
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    className="flex-1"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate("/register");
                    }}
                  >
                    Get Started
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {!isHome && (
        <footer className="safe-bottom safe-x border-t border-slate-200 bg-white text-slate-600">
          <div className="container-xl px-4 py-10 sm:px-6">
            <div className="row g-4">
              <div className="col-12 col-md-6 space-y-3">
                <span className="font-[var(--font-display)] text-base font-extrabold text-[#102A43]">
                  Smart Health Triage
                </span>
                <p className="max-w-md text-xs leading-relaxed text-slate-500">
                  MERN + FastAPI ML Conversational Pre-Consultation System for structured multilingual
                  symptom gathering, independent red-flag screening, and specialist recommendation.
                </p>
                <div className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800">
                  <PhoneCall className="h-3.5 w-3.5 shrink-0 text-red-600" />
                  <span>
                    Medical emergency? Call <strong>112</strong> / <strong>108</strong> /{" "}
                    <strong>911</strong> immediately.
                  </span>
                </div>
              </div>

              <div className="col-6 col-md-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#102A43]">Platform</p>
                <ul className="mt-3 space-y-2 text-xs text-slate-500">
                  <li>
                    <Link to="/" className="transition-colors hover:text-[#2563EB]">
                      Home
                    </Link>
                  </li>
                  <li>
                    <Link to="/about" className="transition-colors hover:text-[#2563EB]">
                      System Architecture
                    </Link>
                  </li>
                  <li>
                    <Link to="/register" className="transition-colors hover:text-[#2563EB]">
                      Patient &amp; Doctor Sign Up
                    </Link>
                  </li>
                  <li>
                    <Link to="/login" className="transition-colors hover:text-[#2563EB]">
                      Portal Sign In
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="col-6 col-md-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#102A43]">
                  Safety &amp; Ethics
                </p>
                <ul className="mt-3 space-y-2 text-xs text-slate-500">
                  <li className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                    Non-diagnostic ML guidance
                  </li>
                  <li className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                    Independent red-flag rules
                  </li>
                  <li className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                    Mandatory patient OCR check
                  </li>
                  <li className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                    Server-side secret isolation
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500">
              <p className="font-medium text-slate-700">
                Smart Health Triage — B.Tech CSE Final-Year Research Prototype
              </p>
              <p>
                Educational and pre-consultation decision-support research only. Not a clinical
                diagnosis tool.
              </p>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
