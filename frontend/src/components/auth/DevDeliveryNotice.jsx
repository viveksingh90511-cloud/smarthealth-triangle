import React from "react";
import { FlaskConical } from "lucide-react";

/**
 * Displays a clearly labelled development-only notice when Email SMTP or SMS provider
 * credentials are not yet configured in backend/.env. Never shown in live/production delivery.
 */
export default function DevDeliveryNotice({ delivery }) {
  if (!delivery || delivery.mode !== "development") return null;

  return (
      <div className="rounded-xl border border-amber-300 bg-amber-50/95 p-3.5 text-xs text-amber-950 shadow-2xs">
        <div className="flex items-start gap-2.5">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
          <div className="space-y-1">
              <p className="font-bold">
                Development Mode ({delivery.provider} not configured)
              </p>
              <p className="leading-relaxed text-amber-900">{delivery.message}</p>
              {delivery.devOtpPreview && (
                <p className="pt-1 font-mono text-sm font-bold text-amber-950">
                  Local Dev OTP Preview: <span className="rounded-md bg-amber-200/80 px-2 py-0.5">{delivery.devOtpPreview}</span>
                </p>
              )}
          </div>
        </div>
      </div>
      );
}
