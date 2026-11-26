import React, { useState } from "react";
import { BadgeCheck, Camera, Mail, Pencil, Trash2 } from "lucide-react";
import { deleteMyAvatar } from "../../api/usersApi.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { Badge } from "../ui/Badge.jsx";
import Button from "../ui/Button.jsx";
import ProfilePhotoModal from "./ProfilePhotoModal.jsx";
import UserAvatar from "./UserAvatar.jsx";

export default function ProfileHeroBanner({
  subtitle,
  extraBadges = null,
  onEditProfileClick,
}) {
  const { user, role, avatarUrl, isPreviewMode, updateUser, clearPreviewAvatar } = useAuth();
  const { addToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [removing, setRemoving] = useState(false);

  const handleEditClick = () => {
    if (typeof onEditProfileClick === "function") {
      onEditProfileClick();
      return;
    }
    const target = document.getElementById("edit-profile");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      const firstInput = target.querySelector("input, select, textarea");
      firstInput?.focus?.();
    }
  };

  const handleQuickRemove = async () => {
    setRemoving(true);
    try {
      if (isPreviewMode) {
        clearPreviewAvatar();
      } else {
        const res = await deleteMyAvatar();
        if (res?.user) updateUser(res.user);
        else updateUser({ profilePhotoUrl: "", profilePhotoUpdatedAt: null });
      }
      addToast({
        type: "success",
        title: "Profile Photo Removed",
        message: "Reverted to initials avatar.",
      });
    } catch (err) {
      addToast({
        type: "error",
        title: "Remove Failed",
        message: err?.message || "Unable to remove profile photo.",
      });
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      <section className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-[#0B162C]/94 via-[#0F2040]/92 to-[#0C2A3B]/90 p-6 text-white shadow-[0_24px_60px_-16px_rgba(2,6,23,0.65)] backdrop-blur-2xl sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-[#06B6D4]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-52 w-52 rounded-full bg-[#4F46E5]/25 blur-3xl"
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <UserAvatar
              src={avatarUrl}
              name={user?.name}
              size="xl"
              ring
              editable
              onEditClick={() => setModalOpen(true)}
            />

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="teal">{role || "USER"}</Badge>
                {!isPreviewMode && user && (
                  <Badge tone="sky">
                    <BadgeCheck className="h-3 w-3" />
                    Verified Account
                  </Badge>
                )}
                {extraBadges}
              </div>

              <h2 className="font-[var(--font-display)] text-2xl font-extrabold tracking-tight text-white">
                {user?.name || "Smart Health User"}
              </h2>

              <p className="inline-flex items-center gap-1.5 text-sm text-cyan-100/90">
                <Mail className="h-3.5 w-3.5 text-cyan-300" />
                <span>{user?.email || "user@smarthealth.local"}</span>
              </p>

              {subtitle && <p className="text-xs text-slate-300">{subtitle}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              size="sm"
              onClick={() => setModalOpen(true)}
            >
              <Camera className="h-3.5 w-3.5" />
              {avatarUrl ? "Change Photo" : "Upload Photo"}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleEditClick}
              className="!border-white/25 !bg-white/10 !text-white hover:!bg-white/20"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Profile
            </Button>

            {avatarUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={removing}
                onClick={handleQuickRemove}
                className="!border-red-400/35 !bg-red-500/15 !text-red-100 hover:!bg-red-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Photo
              </Button>
            )}
          </div>
        </div>
      </section>

      <ProfilePhotoModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}

