import React, { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { getAdminUsers, updateAdminUserStatus } from "../../api/adminApi.js";
import { Badge, StatusBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { TableSkeleton } from "../../components/ui/Skeleton.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_ALL_USERS } from "../../mocks/mockUsers.js";

export default function UserManagementPage() {
  const { isPreviewMode } = useAuth();
  const { addToast } = useToast();
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [liveUsers, setLiveUsers] = useState([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getAdminUsers({ search: query, role: roleFilter });
      setLiveUsers(res.users || []);
    } catch (err) {
      setError(err.message || "Unable to load users.");
    } finally {
      setLoading(false);
    }
  }, [query, roleFilter]);

  useEffect(() => {
    if (isPreviewMode) {
      setLoading(false);
      return;
    }
    const timer = setTimeout(() => loadUsers(), 150);
    return () => clearTimeout(timer);
  }, [isPreviewMode, loadUsers]);

  const handleToggleStatus = async (u) => {
    const nextStatus = u.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    if (isPreviewMode) return;
    try {
      await updateAdminUserStatus(u.id, nextStatus);
      setLiveUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, status: nextStatus } : item)));
      addToast({ type: "info", title: `Account ${nextStatus}`, message: `${u.name} updated.` });
    } catch (err) {
      addToast({ type: "error", title: "Action Failed", message: err.message });
    }
  };

  const filtered = isPreviewMode
    ? MOCK_ALL_USERS.filter((u) => {
        const matchesRole = roleFilter === "ALL" || u.role === roleFilter;
  const q = query.trim().toLowerCase();
  const matchesQuery = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  return matchesRole && matchesQuery;
})
    : liveUsers;

return (
  <div className="space-y-6">
    <PageHeader
      eyebrow="Access Governance"
      title="User Management"
      subtitle="Inspect registered Patients, Doctors, and Administrators across the platform."
    />

      <Card className="p-5">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search user name or email..."
              className="sht-input !pl-10"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="sht-select"
          >
            <option value="ALL">All Roles</option>
            <option value="PATIENT">Patients</option>
            <option value="DOCTOR">Doctors</option>
            <option value="ADMIN">Admins</option>
          </select>
        </div>
      </Card>

      {!isPreviewMode && error ? (
        <ErrorState title="Could not load users" message={error} onRetry={loadUsers} />
      ) : loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-[#F5F8FC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Joined</th>
                    {!isPreviewMode && <th className="px-5 py-3.5 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((u) => (
                        <tr key={u.id} className="transition hover:bg-[#F5F8FC]/70">
                          <td className="px-5 py-3.5">
                            <p className="font-bold text-[#102A43]">{u.name}</p>
                            <p className="text-xs text-[#64748B]">{u.email}</p>
                          </td>
                            <td className="px-5 py-3.5"><Badge tone="teal">{u.role}</Badge></td>
                            <td className="px-5 py-3.5"><StatusBadge status={u.status} /></td>
                            <td className="px-5 py-3.5 text-xs text-[#64748B]">
                              {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : ""}
                            </td>
                            {!isPreviewMode && (
                                <td className="px-5 py-3.5 text-right">
                                  {u.role !== "ADMIN" && (
                                    <Button size="sm" variant="outline" onClick={() => handleToggleStatus(u)}>
                                      {u.status === "SUSPENDED" ? "Activate" : "Suspend"}
                                    </Button>
                                  )}
                                </td>
                    )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
          </div>
              </Card>
      )}
          </div>
          );
}
