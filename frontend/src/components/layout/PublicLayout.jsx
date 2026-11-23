import React, { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { ArrowRight, HeartPulse, Menu, PhoneCall, ShieldCheck, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import Button from "../ui/Button.jsx";

export default function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, role } = useAuth();
  const navigate = useNavigate();

  const dashboardPath =
    role === "DOCTOR"
      ? "/doctor/dashboard"
      : role === "ADMIN"
        ? "/admin/dashboard"
        : "/patient/dashboard";

  return (
        <div className="flex min-h-screen flex-col bg-[#F5F8FC] text-[#172B4D]">
          <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                  <Link to="/" className="flex items-center gap-3 group">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#102A43] via-[#2563EB] to-[#0D9488] text-white shadow-sm transition group-hover:scale-[1.03]">
                      <HeartPulse className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="block font-[var(--font-display)] text-sm font-extrabold tracking-tight text-[#102A43]">
                        Smart Health Triage
                      </span>
                      <span className="block text-[11px] font-medium text-[#0D9488]">
                        AI Pre-Consultation Platform
                      </span>
                    </div>
                  </Link>

                    <nav className="hidden items-center gap-7 md:flex">
                      <NavLink
                        to="/"
                        end
                        className={({ isActive }) =>
                            `text-sm font-semibold transition ${isActive ? "text-[#2563EB]" : "text-[#64748B] hover:text-[#102A43]"}`
                        }
                      >
                        Home
                      </NavLink>
                      <a
                        href="/#features"
                        className="text-sm font-semibold text-[#64748B] transition hover:text-[#102A43]"
                      >
                        Features
                      </a>
                      <a
                        href="/#how-it-works"
                        className="text-sm font-semibold text-[#64748B] transition hover:text-[#102A43]"
                      >
                        How It Works
                      </a>
                      <NavLink
                        to="/about"
                        className={({ isActive }) =>
                            `text-sm font-semibold transition ${isActive ? "text-[#2563EB]" : "text-[#64748B] hover:text-[#102A43]"}`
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
                <Button size="sm" onClick={() => navigate("/register")}>
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-xl p-2 text-[#64748B] transition hover:bg-slate-100 hover:text-[#102A43] md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

                    {mobileOpen && (
                          <div className="animate-fade-in border-t border-slate-200 bg-white px-4 py-4 space-y-2 shadow-lg md:hidden">
                            <Link
                              to="/"
                              onClick={() => setMobileOpen(false)}
                              className="block rounded-xl px-3 py-2 text-sm font-semibold text-[#172B4D] hover:bg-[#F5F8FC]"
                            >
                              Home
                            </Link>
                              <a
                                href="/#features"
                                onClick={() => setMobileOpen(false)}
                                className="block rounded-xl px-3 py-2 text-sm font-semibold text-[#64748B] hover:bg-[#F5F8FC]"
                              >
                                Features
                              </a>
                              <a
                                href="/#how-it-works"
                                onClick={() => setMobileOpen(false)}
                                className="block rounded-xl px-3 py-2 text-sm font-semibold text-[#64748B] hover:bg-[#F5F8FC]"
                              >
                                How It Works
                              </a>
                              <Link
                                to="/about"
                                onClick={() => setMobileOpen(false)}
                                className="block rounded-xl px-3 py-2 text-sm font-semibold text-[#172B4D] hover:bg-[#F5F8FC]"
                              >
                                About Platform
                              </Link>
                                <div className="flex gap-2.5 pt-2">
                                  {isAuthenticated ? (
                                    <Button
                                      size="sm"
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

                                <footer className="border-t border-[#102A43] bg-[#102A43] text-slate-300">
                                  <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
                                    <div className="grid gap-8 md:grid-cols-4">
                                      <div className="md:col-span-2 space-y-3">
                                        <div className="flex items-center gap-2.5">
                                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D9488] text-white">
                                            <HeartPulse className="h-5 w-5" />
                                          </div>
                                          <span className="text-base font-extrabold text-white">Smart Health Triage</span>
                                        </div>
                                        <p className="max-w-md text-xs leading-relaxed text-slate-300">
                                          MERN + FastAPI ML Conversational Pre-Consultation System for structured multilingual
                                          symptom gathering, independent red-flag screening, and specialist recommendation.
                                        </p>
                                        <div className="inline-flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-950/50 px-3 py-2 text-xs text-red-200">
                                          <PhoneCall className="h-3.5 w-3.5 shrink-0 text-red-400" />
                                          <span>Medical emergency? Call <strong>112</strong> / <strong>108</strong> / <strong>911</strong> immediately.</span>
                                        </div>
                                      </div>

                                      <div>
                                        <p className="text-xs font-bold uppercase tracking-wider text-white">Platform</p>
                                        <ul className="mt-3 space-y-2 text-xs">
                                          <li>
                                            <Link to="/" className="hover:text-white transition">Home</Link>
                                          </li>
                                          <li>
                                            <Link to="/about" className="hover:text-white transition">System Architecture</Link>
                                          </li>
                                          <li>
                                            <Link to="/register" className="hover:text-white transition">Patient &amp; Doctor Sign Up</Link>
                                          </li>
                                          <li>
                                            <Link to="/login" className="hover:text-white transition">Portal Sign In</Link>
                                          </li>
                                        </ul>
                                      </div>

                                      <div>
                                        <p className="text-xs font-bold uppercase tracking-wider text-white">Safety &amp; Ethics</p>
                                        <ul className="mt-3 space-y-2 text-xs text-slate-300">
                                          <li className="flex items-center gap-1.5">
                                            <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />
                                            Non-diagnostic ML guidance
                                          </li>
                                          <li className="flex items-center gap-1.5">
                                            <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />
                                            Independent red-flag rules
                                          </li>
                                          <li className="flex items-center gap-1.5">
                                            <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />
                                            Mandatory patient OCR check
                                          </li>
                                          <li className="flex items-center gap-1.5">
                                            <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />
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
                                        Educational and pre-consultation decision-support research only. Not a clinical diagnosis tool.
                                      </p>
                                    </div>
                                  </div>
                                </footer>
                              </div>
                              );
}
