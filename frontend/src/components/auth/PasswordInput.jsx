import React, { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";

export default function PasswordInput({
  id,
  label,
  placeholder = "••••••••",
  error,
  registration,
  autoComplete = "current-password",
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      {label && (
          <label htmlFor={id} className="sht-label">
            {label}
          </label>
      )}
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              id={id}
              type={visible ? "text" : "password"}
              autoComplete={autoComplete}
              placeholder={placeholder}
              className="sht-input !pl-10 !pr-10"
              {...registration}
            />
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              aria-label={visible ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#102A43]"
            >
              {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {error && <p className="mt-1 text-xs font-medium text-[#DC2626]">{error}</p>}
        </div>
      );
}
