/**
 * Route Guards - Role-based access control
 *
 * ProtectedRoute: Base guard that checks authentication and optional role.
 * PatientRoute, DoctorRoute, AdminRoute, StaffRoute: Convenience wrappers.
 *
 * The loading spinner uses {{BRAND_PRIMARY_COLOR}} for theming.
 */

import React from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth } from "@/contexts/auth";
import type { UserRole } from "@/contexts/auth/types";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
  redirectTo?: string;
}

export function ProtectedRoute({
  children,
  allowedRoles,
  redirectTo = "/login",
}: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, role } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-muted to-muted/80">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 bg-gradient-to-br from-[{{BRAND_PRIMARY_COLOR}}] to-[{{BRAND_PRIMARY_COLOR}}]/70 rounded-2xl flex items-center justify-center">
            {/* Replace with your LoadingSpinner component */}
            <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Save the attempted URL for redirecting after login
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  // Check role-based access
  if (allowedRoles && role && !allowedRoles.includes(role)) {
    const roleRedirects: Record<UserRole, string> = {
      patient: "/dashboard",
      doctor: "/doctor/dashboard",
      admin: "/admin/dashboard",
    };
    return <Navigate to={roleRedirects[role] || "/dashboard"} replace />;
  }

  return <>{children}</>;
}

// Convenience components for specific roles
export function PatientRoute({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={["patient"]}>{children}</ProtectedRoute>
  );
}

export function DoctorRoute({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute allowedRoles={["doctor"]}>{children}</ProtectedRoute>;
}

export function AdminRoute({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute allowedRoles={["admin"]}>{children}</ProtectedRoute>;
}

export function StaffRoute({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={["doctor", "admin"]}>
      {children}
    </ProtectedRoute>
  );
}
