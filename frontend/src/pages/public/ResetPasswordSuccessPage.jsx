import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import AuthShell from "../../components/auth/AuthShell.jsx";
import Button from "../../components/ui/Button.jsx";

export default function ResetPasswordSuccessPage() {
  const navigate = useNavigate();
  const [seconds, setSeconds] = useState(5);

  useEffect(() => {
    if (seconds <= 0) {
      navigate("/login", { replace: true });
      return undefined;
    }
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds, navigate]);

  return (
    <AuthShell
      title="Password Reset Successful"
      subtitle="Your password has been updated securely and all previous sessions have been signed out."
    >
          <div className="space-y-5 text-center py-2">
            <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-[#16A34A]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
              <p className="text-sm text-[#64748B]">
                Redirecting you to the Sign In page in <strong className="text-[#102A43]">{seconds}</strong> second{seconds === 1 ? "" : "s"}...
              </p>
              <Button
                variant="secondary"
                size="lg"
                className="w-full"
                onClick={() => navigate("/login", { replace: true })}
              >
                Sign In Now
              </Button>
          </div>
        </AuthShell>
        );
}
