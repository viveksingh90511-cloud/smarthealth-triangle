import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  ChevronDown,
  Cpu,
  FileSearch,
  HeartPulse,
  Layers,
  Menu,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import Button from "../ui/Button.jsx";

const PLATFORM_MENU = [
  {
    icon: Activity,
    title: "AI Symptom Triage",
    desc: "Multi-turn EN & Hinglish clinical intake",
    to: "/#features",
    tone: "text-[#06B6D4] bg-cyan-500/10",
  },
  {
    icon: Cpu,
    title: "Calibrated ML Engine",
    desc: "Top-K probabilities & entropy certainty",
    to: "/#how-it-works",
    tone: "text-[#6366F1] bg-indigo-500/10",
  },
  {
    icon: FileSearch,
    title: "Lab Report OCR",
    desc: "OpenCV & PyMuPDF extraction + review",
    to: "/#features",
    tone: "text-[#0D9488] bg-teal-500/10",
  },
  {
    icon: Layers,
    title: "System Architecture",
    desc: "4-layer MERN + FastAPI security stack",
    to: "/about",
    tone: "text-[#38BDF8] bg-sky-500/10",
  },
];

export default function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [platformOpen, setPlatformOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef(null);
  const { isAuthenticated, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const dashboardPath =
    role === "DOCTOR"
      ? "/doctor/dashboard"
      : role === "ADMIN"
        ? "/admin/dashboard"
        : "/patient/dashboard";

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setPlatformOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!platformOpen) return undefined;
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setPlatformOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [platformOpen]);

  const handlePlatformNavigate = (target) => {
    setPlatformOpen(false);
    setMobileOpen(false);
    if (target.startsWith("/#")) {
      const id = target.slice(2);
      if (location.pathname !== "/") {
        navigate("/");
        setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }), 80);
      } else {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      }
    } else {
      navigate(target);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7FC] text-[#172B4D]">
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled
            ? "border-b border-slate-200/80 bg-white/82 backdrop-blur-xl shadow-[0_8px_32px_-12px_rgba(6,13,30,0.14)]"
            : "border-b border-slate-200/60 bg-white/75 backdrop-blur-lg"
        }`}
      >
        <span
          aria-hidden="true"
          className={`block h-[2px] w-full bg-gradient-to-r from-[#4F46E5] via-[#06B6D4] to-[#0D9488] transition-opacity duration-300 ${
            scrolled ? "opacity-100" : "opacity-65"
          }`}
        />
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="group flex items-center gap-3">
            <div className="animate-pulse-glow flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#060D1E] via-[#4F46E5] to-[#06B6D4] text-white shadow-md transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <span className="block font-[var(--font-display)] text-sm font-extrabold tracking-tight text-[#102A43]">
                Smart Health{" "}
                <span className="bg-gradient-to-r from-[#4F46E5] to-[#06B6D4] bg-clip-text text-transparent">
                  Triage
                </span>
              </span>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-[#0D9488]">
                <Sparkles className="h-2.5 w-2.5 text-[#4F46E5]" />
                AI Pre-Consultation Platform
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `sht-nav-link rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  isActive
                    ? "bg-indigo-50/80 text-[#4F46E5]"
                    : "text-[#475569] hover:text-[#102A43]"
                }`
              }
            >
              {({ isActive }) => <span data-active={isActive}>Home</span>}
            </NavLink>

            <a
              href="/#features"
              className="sht-nav-link rounded-xl px-3.5 py-2 text-sm font-semibold text-[#475569] transition hover:text-[#102A43]"
            >
              Features
            </a>

            <a
              href="/#how-it-works"
              className="sht-nav-link rounded-xl px-3.5 py-2 text-sm font-semibold text-[#475569] transition hover:text-[#102A43]"
            >
              How It Works
            </a>

            {/* Interactive Platform Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setPlatformOpen((p) => !p)}
                aria-expanded={platformOpen}
                className={`sht-nav-link inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  platformOpen
                    ? "bg-slate-100/80 text-[#102A43]"
                    : "text-[#475569] hover:text-[#102A43]"
                }`}
              >
                <span>Platform</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    platformOpen ? "rotate-180 text-[#4F46E5]" : ""
                  }`}
                />
              </button>

              {platformOpen && (
                <div className="animate-slide-down absolute left-0 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 p-2 shadow-[0_20px_50px_-14px_rgba(6,13,30,0.22)] backdrop-blur-xl">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    Core Modules
                  </div>
                  <div className="space-y-1">
                    {PLATFORM_MENU.map(({ icon: Icon, title, desc, to, tone }) => (
                      <button
                        key={title}
                        type="button"
                        onClick={() => handlePlatformNavigate(to)}
                        className="flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition hover:bg-[#F4F7FC]"
                      >
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tone}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-xs font-bold text-[#102A43]">{title}</p>
                          <p className="text-[11px] text-[#64748B]">{desc}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <NavLink
              to="/about"
              className={({ isActive }) =>
                `sht-nav-link rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  isActive
                    ? "bg-indigo-50/80 text-[#4F46E5]"
                    : "text-[#475569] hover:text-[#102A43]"
                }`
              }
            >
              About Platform
            </NavLink>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            {isAuthenticated ? (
              <Button size="sm" variant="secondary" onClick={() => navigate(dashboardPath)}>
                Open {role} Portal
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => navigate("/login")}>
                  Sign In
                </Button>
                <Button size="sm" variant="secondary" onClick={() => navigate("/register")}>
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-xl border border-slate-200/80 bg-white/80 p-2 text-[#475569] transition hover:bg-slate-100 hover:text-[#102A43] md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="animate-slide-down space-y-2 border-t border-slate-200/80 bg-white/95 px-4 py-4 shadow-xl backdrop-blur-xl md:hidden">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm font-semibold text-[#172B4D] hover:bg-[#F4F7FC]"
            >
              Home
            </Link>
            <a
              href="/#features"
              onClick={() => setMobileOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm font-semibold text-[#64748B] hover:bg-[#F4F7FC]"
            >
              Features
            </a>
            <a
              href="/#how-it-works"
              onClick={() => setMobileOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm font-semibold text-[#64748B] hover:bg-[#F4F7FC]"
            >
              How It Works
            </a>
            <Link
              to="/about"
              onClick={() => setMobileOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm font-semibold text-[#172B4D] hover:bg-[#F4F7FC]"
            >
              About Platform
            </Link>
            <div className="flex gap-2.5 pt-2">
              {isAuthenticated ? (
                <Button
                  size="sm"
                  variant="secondary"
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
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate("/register");
                    }}
                  >
                    Register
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

      <footer className="relative overflow-hidden bg-[#060D1E] text-slate-300">
        <span
          aria-hidden="true"
          className="block h-[2px] w-full bg-gradient-to-r from-[#4F46E5] via-[#06B6D4] to-[#0D9488]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/4 h-56 w-56 rounded-full bg-[#4F46E5]/15 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="space-y-3 md:col-span-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-white shadow-md">
                  <HeartPulse className="h-5 w-5" />
                </div>
                <span className="font-[var(--font-display)] text-base font-extrabold text-white">
                  Smart Health Triage
                </span>
              </div>
              <p className="max-w-md text-xs leading-relaxed text-slate-300">
                MERN + FastAPI ML Conversational Pre-Consultation System for structured multilingual
                symptom gathering, independent red-flag screening, and specialist recommendation.
              </p>
              <div className="inline-flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-950/60 px-3.5 py-2 text-xs text-red-200 backdrop-blur-xs">
                <PhoneCall className="h-3.5 w-3.5 shrink-0 text-red-400" />
                <span>
                  Medical emergency? Call <strong>112</strong> / <strong>108</strong> /{" "}
                  <strong>911</strong> immediately.
                </span>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white">Platform</p>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <Link to="/" className="transition hover:text-cyan-300">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="transition hover:text-cyan-300">
                    System Architecture
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="transition hover:text-cyan-300">
                    Patient &amp; Doctor Sign Up
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="transition hover:text-cyan-300">
                    Portal Sign In
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white">
                Safety &amp; Ethics
              </p>
              <ul className="mt-3 space-y-2 text-xs text-slate-300">
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#06B6D4]" />
                  Non-diagnostic ML guidance
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#06B6D4]" />
                  Independent red-flag rules
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#06B6D4]" />
                  Mandatory patient OCR check
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#06B6D4]" />
                  Server-side secret isolation
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400">
            <p className="font-medium text-slate-300">
              Smart Health Triage — B.Tech CSE Final-Year Research Prototype
            </p>
            <p>
              Educational and pre-consultation decision-support research only. Not a clinical
              diagnosis tool.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
