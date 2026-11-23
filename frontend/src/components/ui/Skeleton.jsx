import React from "react";

export function Skeleton({ className = "h-4 w-full" }) {
  return <div className={`skeleton-shimmer rounded-lg ${className}`} />;
}

  export function CardSkeleton({ lines = 3 }) {
    return (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-3">
          <Skeleton className="h-3.5 w-1/3" />
          <Skeleton className="h-7 w-1/2" />
          {Array.from({ length: Math.max(1, lines - 2) }, (_, idx) => (
            <Skeleton key={idx} className="h-3 w-2/3" />
          ))}
        </div>
        );
}

        export function DashboardSkeleton() {
  return (
        <div className="space-y-6 animate-fade-in">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-56 w-full" />
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-3">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          </div>
        </div>
        );
}

        export function TableSkeleton({rows = 5}) {
  return (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
          <Skeleton className="h-8 w-full" />
          {Array.from({ length: rows }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
        );
}

        export function ChatSkeleton() {
  return (
        <div className="flex-1 space-y-4 bg-[#F5F8FC] p-5">
          <div className="flex gap-3">
            <Skeleton className="h-8 w-8 rounded-full shrink-0" />
            <Skeleton className="h-16 w-3/4 rounded-2xl" />
          </div>
          <div className="flex justify-end">
            <Skeleton className="h-12 w-2/3 rounded-2xl" />
          </div>
          <div className="flex gap-3">
            <Skeleton className="h-8 w-8 rounded-full shrink-0" />
            <Skeleton className="h-14 w-1/2 rounded-2xl" />
          </div>
        </div>
        );
}
