import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import Lenis from "lenis";
import { Menu, PhoneCall, ShieldCheck, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import CursorGlow4D from "../motion/CursorGlow4D.jsx";
import SceneErrorBoundary from "../motion/SceneErrorBoundary.jsx";
import NavbarProfileMenu from "../profile/NavbarProfileMenu.jsx";
import Button from "../ui/Button.jsx";

const LazySpaceBackground3D = lazy(() => import("../motion/SpaceBackground3D.jsx"));
const SPACE_BG_ROUTES = new Set(["/features", "/workflow", "/about"]);

export default function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { isAuthenticated, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isTest = import.meta.env.MODE === "test";
  const reduceMotion = useReducedMotion() || isTest;
  const isHome = location.pathname === "/";
  const lenisRef = useRef(null);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });

  const dashboardPath =
    role === "DOCTOR"
      ? "/doctor/dashboard"
      : role === "ADMIN"
        ? "/admin/dashboard"
        : "/patient/dashboard";

  // Lenis smooth scrolling on public routes (disabled in tests & reduced-motion)
  useEffect(() => {
    if (isTest || typeof window === "undefined") return undefined;
    if (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [isTest]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
    lenisRef.current?.scrollTo?.(0, { immediate: true });
  }, [location.pathname, location.hash]);

  return (
    <div className="relative flex min-h-screen flex-col bg-[#060B18] text-white">
      {SPACE_BG_ROUTES.has(location.pathname) && !isTest && (
        <SceneErrorBoundary>
          <Suspense fallback={null}>
            <LazySpaceBackground3D />
          </Suspense>
        </SceneErrorBoundary>
      )}
      <CursorGlow4D />

      <header
        className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${scrolled || !isHome
            ? "border-b border-white/10 bg-[#060B18]/85 backdrop-blur-xl shadow-[0_10px_36px_-12px_rgba(2,6,23,0.75)]"
            : "border-b border-transparent bg-transparent"
          }`}
      >
        {/* Subtle scroll progress bar */}
        {!isTest && (
          <motion.div
            aria-hidden="true"
            style={{ scaleX, transformOrigin: "0% 50%" }}
            className="h-[2px] w-full bg-gradient-to-r from-[#3B82F6] via-[#06B6D4] to-[#2DD4BF]"
          />
        )}

        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link to="/" className="font-[var(--font-display)] text-base font-extrabold tracking-tight text-white">
            Smart Health
          </Link>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `relative py-1 text-xs font-semibold tracking-wide transition ${isActive ? "text-white" : "text-slate-400 hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>Home</span>
                  {isActive && (
                    <span className="absolute right-0 -bottom-1 left-0 h-[2px] rounded-full bg-[#3B82F6] shadow-[0_0_8px_#3B82F6]" />
                  )}
                </>
              )}
            </NavLink>

            <NavLink
              to="/features"
              className={({ isActive }) =>
                `relative py-1 text-xs font-semibold tracking-wide transition ${isActive ? "text-white" : "text-slate-400 hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>Features</span>
                  {isActive && (
                    <span className="absolute right-0 -bottom-1 left-0 h-[2px] rounded-full bg-[#3B82F6] shadow-[0_0_8px_#3B82F6]" />
                  )}
                </>
              )}
            </NavLink>

            <NavLink
              to="/workflow"
              className={({ isActive }) =>
                `relative py-1 text-xs font-semibold tracking-wide transition ${isActive ? "text-white" : "text-slate-400 hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>Workflow</span>
                  {isActive && (
                    <span className="absolute right-0 -bottom-1 left-0 h-[2px] rounded-full bg-[#3B82F6] shadow-[0_0_8px_#3B82F6]" />
                  )}
                </>
              )}
            </NavLink>

            <NavLink
              to="/about"
              className={({ isActive }) =>
                `relative py-1 text-xs font-semibold tracking-wide transition ${isActive ? "text-white" : "text-slate-400 hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>About</span>
                  {isActive && (
                    <span className="absolute right-0 -bottom-1 left-0 h-[2px] rounded-full bg-[#3B82F6]" />
                  )}
                </>
              )}
            </NavLink>

            {!isAuthenticated && (
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  `relative py-1 text-xs font-semibold tracking-wide transition ${isActive ? "text-white" : "text-slate-400 hover:text-white"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>Sign In</span>
                    {isActive && (
                      <span className="absolute right-0 -bottom-1 left-0 h-[2px] rounded-full bg-[#3B82F6]" />
                    )}
                  </>
                )}
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate(dashboardPath)}
                  className="hidden rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-bold text-white shadow-[0_0_24px_-4px_rgba(59,130,246,0.75)] transition hover:bg-[#2563EB] md:inline-flex"
                >
                  Open {role} Portal
                </button>
                <NavbarProfileMenu compact />
              </>
            ) : (
              <button
                type="button"
                onClick={() => navigate("/register")}
                className="hidden rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-bold text-white shadow-[0_0_24px_-4px_rgba(59,130,246,0.75)] transition hover:bg-[#2563EB] md:inline-flex"
              >
                Get Started
              </button>
            )}

            <button
              type="button"
              className="rounded-lg border border-white/15 bg-white/8 p-2 text-slate-200 transition hover:bg-white/15 hover:text-white md:hidden"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={isTest ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-2 overflow-hidden border-t border-white/10 bg-[#060B18]/96 px-5 py-4 shadow-2xl backdrop-blur-2xl md:hidden"
            >
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl px-3 py-2 text-sm font-semibold text-white hover:bg-white/10"
              >
                Home
              </Link>
              <Link
                to="/features"
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10 hover:text-white"
              >
                Features
              </Link>
              <Link
                to="/workflow"
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10 hover:text-white"
              >
                Workflow
              </Link>
              <Link
                to="/about"
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl px-3 py-2 text-sm font-semibold text-white hover:bg-white/10"
              >
                About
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
                      className="flex-1 !border-white/25 !bg-white/10 !text-white hover:!bg-white/20"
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
                      Get Started
                    </Button>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className={isHome ? "relative z-10 flex-1" : "relative z-10 flex-1 pt-16"}>
        {reduceMotion ? (
          <Outlet />
        ) : (
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <Outlet />
          </motion.div>
        )}
      </main>

      {!isHome && (
        <footer className="relative z-10 overflow-hidden border-t border-white/10 bg-[#040711]/90 text-slate-300">
          <div className="relative mx-auto max-w-7xl px-5 py-12 sm:px-8">
            <div className="grid gap-8 md:grid-cols-4">
              <div className="space-y-3 md:col-span-2">
                <span className="font-[var(--font-display)] text-base font-extrabold text-white">
                  Smart Health Triage
                </span>
                <p className="max-w-md text-xs leading-relaxed text-slate-400">
                  MERN + FastAPI ML Conversational Pre-Consultation System for structured multilingual
                  symptom gathering, independent red-flag screening, and specialist recommendation.
                </p>
                <div className="inline-flex items-center gap-2 rounded-xl border border-red-400/25 bg-red-950/50 px-3.5 py-2 text-xs text-red-200">
                  <PhoneCall className="h-3.5 w-3.5 shrink-0 text-red-400" />
                  <span>
                    Medical emergency? Call <strong>112</strong> / <strong>108</strong> /{" "}
                    <strong>911</strong> immediately.
                  </span>
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-white">Platform</p>
                <ul className="mt-3 space-y-2 text-xs text-slate-400">
                  <li>
                    <Link to="/" className="transition hover:text-white">
                      Home
                    </Link>
                  </li>
                  <li>
                    <Link to="/about" className="transition hover:text-white">
                      System Architecture
                    </Link>
                  </li>
                  <li>
                    <Link to="/register" className="transition hover:text-white">
                      Patient &amp; Doctor Sign Up
                    </Link>
                  </li>
                  <li>
                    <Link to="/login" className="transition hover:text-white">
                      Portal Sign In
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-white">
                  Safety &amp; Ethics
                </p>
                <ul className="mt-3 space-y-2 text-xs text-slate-400">
                  <li className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Non-diagnostic ML guidance
                  </li>
                  <li className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Independent red-flag rules
                  </li>
                  <li className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Mandatory patient OCR check
                  </li>
                  <li className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
                    Server-side secret isolation
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500">
              <p className="font-medium text-slate-400">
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
