import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, ChevronDown, LogOut, Pencil, Settings, UserCircle } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import ProfilePhotoModal from "./ProfilePhotoModal.jsx";
import UserAvatar from "./UserAvatar.jsx";

function getRolePaths(role) {
  switch (role) {
    case "DOCTOR":
      return {
        profile: "/doctor/profile",
        settings: "/doctor/profile",
      };
    case "ADMIN":
      return {
        profile: "/admin/profile",
        settings: "/admin/profile",
      };
    case "PATIENT":
    default:
      return {
        profile: "/patient/profile",
        settings: "/patient/settings",
      };
  }
}

export default function NavbarProfileMenu({ compact = false }) {
  const { user, role, avatarUrl, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const containerRef = useRef(null);

  const paths = getRolePaths(role);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  if (!user) return null;

  const handleNavigate = (to, state) => {
    setMenuOpen(false);
    navigate(to, state ? { state } : undefined);
  };

  const handleOpenPhotoModal = () => {
    setMenuOpen(false);
    setPhotoModalOpen(true);
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate("/login");
  };

  return (
    <>
      <div className="relative" ref={containerRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label="Open profile menu"
          className="group inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pr-2.5 pl-1 text-left text-[#102A43] transition-colors hover:border-blue-300 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        >
          <UserAvatar src={avatarUrl} name={user.name} size={compact ? "xs" : "sm"} ring />
          {!compact && (
            <span className="hidden max-w-[120px] truncate text-xs font-semibold text-[#102A43] xl:inline">
              {user.name}
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${menuOpen ? "rotate-180 text-[#2563EB]" : ""
              }`}
          />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Profile actions"
            className="animate-slide-down absolute right-0 z-50 mt-2 w-68 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-white/15 bg-[#0A1328]/96 text-white shadow-[0_24px_60px_-14px_rgba(2,6,23,0.85)] backdrop-blur-2xl"
          >
            <div className="flex items-center gap-3 border-b border-white/10 bg-white/5 px-4 py-3.5">
              <UserAvatar src={avatarUrl} name={user.name} size="md" ring />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{user.name}</p>
                <p className="truncate text-[11px] text-slate-300">{user.email}</p>
                <span className="mt-1 inline-block rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-cyan-200">
                  {role}
                </span>
              </div>
            </div>

            <div className="space-y-0.5 p-2 text-xs">
              <button
                type="button"
                role="menuitem"
                onClick={() => handleNavigate(paths.profile)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
              >
                <UserCircle className="h-4 w-4 text-cyan-300" />
                View Profile
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => handleNavigate(paths.profile, { focusEdit: true })}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
              >
                <Pencil className="h-4 w-4 text-indigo-300" />
                Edit Profile
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleOpenPhotoModal}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
              >
                <Camera className="h-4 w-4 text-teal-300" />
                Upload / Change Photo
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => handleNavigate(paths.settings)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
              >
                <Settings className="h-4 w-4 text-sky-300" />
                Account Settings
              </button>
            </div>

            <div className="border-t border-white/10 p-2">
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-red-200 transition hover:bg-red-500/15 hover:text-red-100"
              >
                <LogOut className="h-4 w-4 text-red-300" />
                Logout
              </button>
            </div>
          </div>
        )}
      </div>

      <ProfilePhotoModal open={photoModalOpen} onClose={() => setPhotoModalOpen(false)} />
    </>
  );
}

