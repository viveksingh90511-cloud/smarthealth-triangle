import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { CardSkeleton } from "../ui/Skeleton.jsx";

export default function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, role, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <div className="mx-auto max-w-4xl p-6 space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    const fallback = `/${role.toLowerCase()}/dashboard`;
    return <Navigate to={fallback} replace />;
  }

  return <Outlet />;
}
