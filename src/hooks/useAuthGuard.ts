import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthState } from "@/contexts/auth/hooks";

type Role = "patient" | "doctor" | "admin";

interface GuardOptions {
  requiredRole?: Role | Role[];
  requireApproved?: boolean;
  redirectTo?: string;
}

/**
 * Route guard hook — redirects unauthorized users.
 *
 * @example
 * // Patient-only page
 * useAuthGuard({ requiredRole: "patient" });
 *
 * // Doctor (must be approved)
 * useAuthGuard({ requiredRole: "doctor", requireApproved: true });
 *
 * // Admin only
 * useAuthGuard({ requiredRole: "admin" });
 *
 * // Staff (doctor OR admin)
 * useAuthGuard({ requiredRole: ["doctor", "admin"] });
 */
export function useAuthGuard(options: GuardOptions = {}) {
  const { user, role, isAuthenticated, isLoading } = useAuthState();
  const navigate = useNavigate();

  const {
    requiredRole,
    requireApproved = false,
    redirectTo = "/login",
  } = options;

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated || !user) {
      navigate(redirectTo, { replace: true });
      return;
    }

    if (requiredRole) {
      const roles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
      if (!roles.includes(role as Role)) {
        // Redirect to appropriate dashboard
        switch (role) {
          case "patient":
            navigate("/dashboard", { replace: true });
            break;
          case "doctor":
            navigate("/doctor/dashboard", { replace: true });
            break;
          case "admin":
            navigate("/admin/dashboard", { replace: true });
            break;
          default:
            navigate(redirectTo, { replace: true });
        }
        return;
      }
    }

    // Check doctor approval status
    if (requireApproved && role === "doctor") {
      const status = user.app_metadata?.status;
      if (status !== "approved") {
        navigate("/doctor/pending", { replace: true });
      }
    }
  }, [isAuthenticated, isLoading, user, role, requiredRole, requireApproved, navigate, redirectTo]);

  return { isLoading, isAuthenticated, user, role };
}
