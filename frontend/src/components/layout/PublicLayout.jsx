import React, { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { HeartPulse, Menu, X } from "lucide-react";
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
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold text-slate-900">Smart Health Triage</span>
              <span className="block text-[11px] text-slate-500">AI Pre-Consultation Assistant</span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `text-sm font-medium ${isActive ? "text-teal-700" : "text-slate-600 hover:text-slate-900"}`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) =>
                `text-sm font-medium ${isActive ? "text-teal-700" : "text-slate-600 hover:text-slate-900"}`
              }
            >
              About Platform
            </NavLink>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            {isAuthenticated ? (
              <Button size="sm" onClick={() => navigate(dashboardPath)}>
                Open {role} Portal
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => navigate("/login")}>
                  Sign In
                </Button>
                <Button size="sm" onClick={() => navigate("/register")}>
                  Get Started
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 space-y-2 md:hidden">
            <Link to="/" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Home
            </Link>
            <Link to="/about" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              About Platform
            </Link>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={() => { setMobileOpen(false); navigate("/login"); }}>
                Sign In
              </Button>
              <Button size="sm" className="flex-1" onClick={() => { setMobileOpen(false); navigate("/register"); }}>
                Register
              </Button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-7xl px-4">
          <p className="font-medium text-slate-700">
            Smart Health Triage — B.Tech CSE Final-Year Research Prototype
          </p>
          <p className="mt-1">
            For educational and pre-consultation decision-support research only. Not a substitute for professional medical diagnosis or emergency care.
          </p>
        </div>
      </footer>
    </div>
  );
}
