import React from "react";
import { Card } from "./Card.jsx";

export default function StatCard({ label, value, helper, icon: Icon, accent = "teal" }) {
  const accentStyles = {
    teal: "bg-teal-50 text-[#0D9488] ring-1 ring-teal-200/70",
    sky: "bg-[#E0F2FE] text-[#2563EB] ring-1 ring-sky-200/70",
    blue: "bg-[#E0F2FE] text-[#2563EB] ring-1 ring-sky-200/70",
    navy: "bg-slate-100 text-[#102A43] ring-1 ring-slate-200",
    amber: "bg-amber-50 text-[#F59E0B] ring-1 ring-amber-200/70",
    red: "bg-red-50 text-[#DC2626] ring-1 ring-red-200/70",
  };

  return (
      <Card hoverable className="p-5">
        <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">{label}</p>
              <p className="mt-2 truncate text-2xl font-extrabold tabular-nums text-[#102A43]">{value}</p>
              {helper && <p className="mt-1 truncate text-xs text-[#64748B]">{helper}</p>}
            </div>
            {Icon && (
                <div className={`shrink-0 rounded-xl p-2.5 ${accentStyles[accent] || accentStyles.teal}`}>
                  <Icon className="h-5 w-5" />
                </div>
        )}
              </div>
    </Card>
          );
}
