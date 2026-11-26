import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { updateMyUserProfile } from "../../api/usersApi.js";
import ProfileHeroBanner from "../../components/profile/ProfileHeroBanner.jsx";
import { Badge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export default function AdminProfilePage() {
  const { user, isPreviewMode, updateUser } = useAuth();
  const { addToast } = useToast();
  const location = useLocation();
  const [name, setName] = useState(user?.name || "System Administrator");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  useEffect(() => {
    if (location.state?.focusEdit) {
      const target = document.getElementById("edit-profile");
      target?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      target?.querySelector?.("input")?.focus?.();
    }
  }, [location.state]);

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      addToast({ type: "error", title: "Validation Error", message: "Name must be at least 2 characters." });
      return;
    }

    if (isPreviewMode) {
      updateUser({ name: trimmed });
      addToast({
        type: "success",
        title: "Admin Profile Updated (Preview)",
        message: "Saved locally in preview mode.",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await updateMyUserProfile({ name: trimmed });
      if (res?.user) {
        updateUser(res.user);
      } else {
        updateUser({ name: trimmed });
      }
      addToast({
        type: "success",
        title: "Admin Profile Saved",
        message: "Administrator account details updated.",
      });
    } catch (err) {
      addToast({ type: "error", title: "Update Failed", message: err?.message || "Unable to save changes." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Administration & Governance"
        title="Admin Profile"
        subtitle="Manage your administrator avatar, display identity, and account security posture."
        action={
          <Badge tone="sky">
            <ShieldCheck className="h-3.5 w-3.5" />
            Privileged Role
          </Badge>
        }
      />

      <ProfileHeroBanner subtitle="System Operations & Doctor Credential Governance" />

      <Card id="edit-profile">
        <CardHeader
          title="Administrator Account Details"
          subtitle="Update your display name while preserving your verified admin email and permissions"
        />
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="sht-label" htmlFor="admin-name-input">
                  Full Name
                </label>
                <input
                  id="admin-name-input"
                  className="sht-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={100}
                />
              </div>

              <div>
                <label className="sht-label" htmlFor="admin-email-input">
                  Administrator Email
                </label>
                <input
                  id="admin-email-input"
                  className="sht-input"
                  value={user?.email || ""}
                  disabled
                />
              </div>

              <div>
                <label className="sht-label">Role</label>
                <input className="sht-input" value={user?.role || "ADMIN"} disabled />
              </div>

              <div>
                <label className="sht-label">Account Status</label>
                <input className="sht-input" value={user?.accountStatus || "ACTIVE"} disabled />
              </div>
            </div>

            <Button type="submit" loading={saving}>
              Save Profile Changes
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

