import React, { Suspense, lazy } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, ShieldAlert } from "lucide-react";
import SceneErrorBoundary from "../../components/motion/SceneErrorBoundary.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const LazyHealth4DBackground = lazy(() => import("../../components/motion/Health4DBackground.jsx"));
const LazyResolutesHero3D = lazy(() => import("../../components/motion/ResolutesHero3D.jsx"));

export default function LandingPage() {
  const navigate = useNavigate();
  const { loginAsPreviewRole, allowPreviewMode } = useAuth();
  const isTest = import.meta.env.MODE === "test";

  const handleQuickDemo = (role) => {
    loginAsPreviewRole(role);
    navigate(`/${role.toLowerCase()}/dashboard`);
  };

  return (
    <div className="relative h-screen min-h-[600px] w-full overflow-hidden bg-[#050b1a] text-white">
      {/* FULL-SCREEN 100vh 4D HEALTH UNIVERSE + 3D SMART HOSPITAL STAGE */}
      <section aria-label="3D Smart Hospital Stage" className="relative h-full w-full">
        {!isTest && (
          <>
            {/* Base 4D Cosmic Health Constellation, Moving Stars, DNA & ECG Heartbeat Layer */}
            <div className="absolute inset-0 z-0">
              <SceneErrorBoundary>
                <Suspense fallback={null}>
                  <LazyHealth4DBackground />
                </Suspense>
              </SceneErrorBoundary>
            </div>

            {/* Foreground Transparent 3D Universe Planets, Hospital, DNA, Robot Doctor & Ambulance */}
            <div className="absolute inset-0 z-10">
              <SceneErrorBoundary>
                <Suspense fallback={null}>
                  <LazyResolutesHero3D />
                </Suspense>
              </SceneErrorBoundary>
            </div>
          </>
        )}

        {/* Minimal Top-Center Title Overlay — keeps center 3D scene completely unobstructed */}
        <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex flex-col items-center px-4 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/25 bg-[#060B18]/60 px-3 py-1 text-[11px] font-semibold text-blue-200 backdrop-blur-md">
            <Activity className="h-3 w-3 text-[#38BDF8]" />
            <span>Safety-First Conversational AI · MERN + FastAPI ML</span>
          </div>
          <h1 className="mt-2 text-lg font-bold tracking-tight text-white/90 sm:text-xl">
            Your Health,{" "}
            <span className="sht-text-gradient animate-gradient-flow">Smarter Decisions.</span>
          </h1>
        </div>

        {/* Ultra-Slim Bottom Glass Dock */}
        <div className="absolute inset-x-4 bottom-4 z-30 mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-[#060B18]/65 px-4 py-2 text-[11px] text-slate-300 backdrop-blur-xl">
          <p className="flex items-center gap-1.5 text-slate-300">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
            <span>
              Educational &amp; Pre-Consultation Research Prototype — Not a medical diagnosis tool.
            </span>
          </p>

          {allowPreviewMode && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleQuickDemo("PATIENT")}
                className="rounded-lg bg-gradient-to-r from-[#2563EB] to-[#06B6D4] px-2.5 py-1 text-[11px] font-bold text-white transition hover:brightness-110"
              >
                Preview Patient Portal
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo("DOCTOR")}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
              >
                Doctor
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo("ADMIN")}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="ml-1 text-[11px] font-semibold text-cyan-300 transition hover:text-white hover:underline"
              >
                Sign In →
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
