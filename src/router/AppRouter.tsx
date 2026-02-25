import React, { Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { AuthProvider, useAuth } from "@/contexts/auth";
import { ThemeProvider } from "@/contexts/ThemeProvider";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { PatientRoute, DoctorRoute, AdminRoute } from "./ProtectedRoute";
import { Toaster } from "@/components/ui/sonner";
import { lazyWithRetry } from "@/lib/lazyWithRetry";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

// ─── Auth Pages ──────────────────────────────────────────────────────────────
// Login is eagerly loaded (primary entry point), rest are lazy for bundle splitting
import { Login } from "@/pages/auth/Login";

const Register = lazyWithRetry(() =>
  import("@/pages/auth/Register").then((m) => ({ default: m.Register })),
);
const ForgotPassword = lazyWithRetry(() =>
  import("@/pages/auth/ForgotPassword").then((m) => ({
    default: m.ForgotPassword,
  })),
);
const ResetPassword = lazyWithRetry(() =>
  import("@/pages/auth/ResetPassword").then((m) => ({
    default: m.ResetPassword,
  })),
);
const AuthCallback = lazyWithRetry(() =>
  import("@/pages/auth/AuthCallback").then((m) => ({
    default: m.AuthCallback,
  })),
);
const VerifyEmail = lazyWithRetry(() =>
  import("@/pages/auth/VerifyEmail").then((m) => ({ default: m.VerifyEmail })),
);

// ─── Layouts ─────────────────────────────────────────────────────────────────
import { PatientLayout } from "@/components/layouts/PatientLayout";
import { DoctorLayout } from "@/components/layouts/DoctorLayout";
import { AdminLayout } from "@/components/layouts/AdminLayout";

// ─── Patient Pages (lazy) ────────────────────────────────────────────────────
const Dashboard = lazyWithRetry(() =>
  import("@/components/patient/Dashboard").then((m) => ({
    default: m.Dashboard,
  })),
);
const Profile = lazyWithRetry(() =>
  import("@/components/patient/Profile").then((m) => ({ default: m.Profile })),
);
const Payments = lazyWithRetry(() =>
  import("@/components/patient/Payments").then((m) => ({
    default: m.Payments,
  })),
);
const Appointments = lazyWithRetry(() =>
  import("@/components/patient/Appointments").then((m) => ({
    default: m.Appointments,
  })),
);
const Communication = lazyWithRetry(() =>
  import("@/components/patient/Communication").then((m) => ({
    default: m.Communication,
  })),
);
const PatientSupport = lazyWithRetry(() =>
  import("@/components/patient/Support").then((m) => ({
    default: m.Support,
  })),
);
const PatientSettings = lazyWithRetry(() =>
  import("@/components/patient/Settings").then((m) => ({
    default: m.Settings,
  })),
);

// ─── Doctor Pages (lazy) ─────────────────────────────────────────────────────
const DoctorDashboard = lazyWithRetry(() =>
  import("@/components/doctor/DoctorDashboard").then((m) => ({
    default: m.DoctorDashboard,
  })),
);
const PatientList = lazyWithRetry(() =>
  import("@/components/doctor/PatientList").then((m) => ({
    default: m.PatientList,
  })),
);
const PatientDetail = lazyWithRetry(() =>
  import("@/components/doctor/PatientDetail").then((m) => ({
    default: m.PatientDetail,
  })),
);
const CalendarView = lazyWithRetry(() =>
  import("@/components/doctor/CalendarView").then((m) => ({
    default: m.CalendarView,
  })),
);
const DoctorMessages = lazyWithRetry(() =>
  import("@/components/doctor/Messages").then((m) => ({
    default: m.Messages,
  })),
);
const DoctorSettings = lazyWithRetry(() =>
  import("@/components/doctor/DoctorSettings").then((m) => ({
    default: m.DoctorSettings,
  })),
);
const DoctorProfile = lazyWithRetry(() =>
  import("@/components/doctor/DoctorProfile").then((m) => ({
    default: m.DoctorProfile,
  })),
);

// ─── Admin Pages (lazy) ──────────────────────────────────────────────────────
const AdminDashboard = lazyWithRetry(() =>
  import("@/components/admin/AdminDashboard").then((m) => ({
    default: m.AdminDashboard,
  })),
);
const UserManagement = lazyWithRetry(() =>
  import("@/components/admin/UserManagement").then((m) => ({
    default: m.UserManagement,
  })),
);
const DoctorApproval = lazyWithRetry(() =>
  import("@/components/admin/DoctorApproval").then((m) => ({
    default: m.DoctorApproval,
  })),
);
const AuditLog = lazyWithRetry(() =>
  import("@/components/admin/AuditLog").then((m) => ({ default: m.AuditLog })),
);
const SupportTickets = lazyWithRetry(() =>
  import("@/components/admin/SupportTickets").then((m) => ({
    default: m.SupportTickets,
  })),
);
const AdminSettings = lazyWithRetry(() =>
  import("@/components/admin/AdminSettings").then((m) => ({
    default: m.AdminSettings,
  })),
);
const AdminProfile = lazyWithRetry(() =>
  import("@/components/admin/AdminProfile").then((m) => ({
    default: m.AdminProfile,
  })),
);

// ─── Page Loader ─────────────────────────────────────────────────────────────
function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

// ─── Public Route (redirects authenticated users to their portal) ────────────
function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, role } = useAuth();

  if (isLoading) {
    return <PageLoader />;
  }

  if (isAuthenticated && role) {
    const roleRedirects: Record<string, string> = {
      patient: "/dashboard",
      doctor: "/doctor/dashboard",
      admin: "/admin/dashboard",
    };
    return <Navigate to={roleRedirects[role]} replace />;
  }

  return <>{children}</>;
}

// ─── Route Tree ──────────────────────────────────────────────────────────────
function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public Routes */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />
        <Route path="/register" element={<Register />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route
          path="/forgot-password"
          element={
            <PublicRoute>
              <ForgotPassword />
            </PublicRoute>
          }
        />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />

        {/* Patient Routes */}
        <Route
          path="/"
          element={
            <PatientRoute>
              <PatientLayout />
            </PatientRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="profile" element={<Profile />} />
          <Route path="payments" element={<Payments />} />
          <Route path="appointments" element={<Appointments />} />
          <Route path="communication" element={<Communication />} />
          <Route path="support" element={<PatientSupport />} />
          <Route path="support/:ticketId" element={<PatientSupport />} />
          <Route path="settings" element={<PatientSettings />} />
        </Route>

        {/* Doctor Routes */}
        <Route
          path="/doctor"
          element={
            <DoctorRoute>
              <DoctorLayout />
            </DoctorRoute>
          }
        >
          <Route index element={<Navigate to="/doctor/dashboard" replace />} />
          <Route path="dashboard" element={<DoctorDashboard />} />
          <Route path="patients" element={<PatientList />} />
          <Route path="patients/:patientId" element={<PatientDetail />} />
          <Route path="calendar" element={<CalendarView />} />
          <Route path="messages" element={<DoctorMessages />} />
          <Route path="settings" element={<DoctorSettings />} />
          <Route path="profile" element={<DoctorProfile />} />
        </Route>

        {/* Admin Routes */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="users" element={<UserManagement />} />
          <Route path="doctor-approval" element={<DoctorApproval />} />
          <Route
            path="doctor-approval/:doctorId"
            element={<DoctorApproval />}
          />
          <Route path="audit" element={<AuditLog />} />
          <Route path="support" element={<SupportTickets />} />
          <Route path="support/:ticketId" element={<SupportTickets />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="profile" element={<AdminProfile />} />
        </Route>

        {/* 404 - Redirect to login */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
}

// ─── App Root ────────────────────────────────────────────────────────────────
export function AppRouter() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>
              <AppRoutes />
              <Toaster position="top-right" richColors />
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </BrowserRouter>
      {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
}
