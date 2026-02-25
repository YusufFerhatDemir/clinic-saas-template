/**
 * Login Page - Clinic Portal Authentication
 *
 * Features:
 * - Email/password login with role selection
 * - Google & Apple OAuth buttons
 * - Demo login (dev mode only)
 * - Language selector
 * - Theme toggle
 * - Auto-detect role from email (via useEmailRoleLookup)
 *
 * Customize: Replace {{BRAND_PRIMARY_COLOR}}, {{CLINIC_NAME}}, placeholders.
 */

import React, { useState, useCallback } from "react";
import { Link } from "react-router";
import { useAuth } from "@/contexts/auth";
import { authService } from "@/services/api/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { UserRole } from "@/contexts/auth/types";

export function Login() {
  const { signIn } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userType, setUserType] = useState("patient");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isAppleLoading, setIsAppleLoading] = useState(false);

  // Get role-based dashboard path
  const getDashboardPath = (userRole: string): string => {
    const dashboards: Record<string, string> = {
      patient: "/dashboard",
      doctor: "/doctor/dashboard",
      admin: "/admin/dashboard",
    };
    return dashboards[userRole] || "/dashboard";
  };

  // Login handler - use hard redirect to avoid React state sync issues
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const role = await signIn(email, password);
      window.location.href = getDashboardPath(role);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Invalid email or password.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      const demoEmail = import.meta.env.VITE_DEMO_EMAIL || "";
      const demoPassword = import.meta.env.VITE_DEMO_PASSWORD || "";
      const role = await signIn(demoEmail, demoPassword);
      window.location.href = getDashboardPath(role);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Demo login failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      await authService.signInWithGoogle(userType as UserRole);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Google sign-in failed.",
      );
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setError(null);
    setIsAppleLoading(true);
    try {
      await authService.signInWithApple(userType as UserRole);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Apple sign-in failed.");
    } finally {
      setIsAppleLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-muted via-muted/80 to-background p-4 relative overflow-hidden">
      {/* Decorative background shapes */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-[{{BRAND_PRIMARY_COLOR}}]/10 rounded-full -translate-x-1/2 -translate-y-1/2" />
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-accent/10 rounded-full translate-x-1/3 translate-y-1/3" />

      <div className="w-full max-w-md relative z-10">
        <Card className="border-border shadow-2xl bg-card overflow-hidden">
          <CardHeader className="text-center space-y-4 pb-4 pt-8">
            {/* Logo and Brand — replace with your logo component */}
            <div className="mx-auto space-y-2">
              <div className="w-20 h-20 bg-gradient-to-br from-[{{BRAND_PRIMARY_COLOR}}] to-[{{BRAND_PRIMARY_COLOR}}]/70 rounded-2xl mx-auto flex items-center justify-center">
                <span className="text-white text-2xl font-bold">
                  {"{{CLINIC_NAME}}".charAt(0)}
                </span>
              </div>
              <div className="text-muted-foreground text-[10px] tracking-widest uppercase">
                {"{{CLINIC_NAME}}"} Health Portal
              </div>
            </div>

            <h1 className="text-2xl font-normal text-foreground">
              Welcome back
            </h1>
          </CardHeader>

          <CardContent className="space-y-5 px-6">
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* User Type Selector */}
              <div className="space-y-2">
                <Label htmlFor="userType" className="text-sm font-semibold">
                  User type
                </Label>
                <Select value={userType} onValueChange={setUserType}>
                  <SelectTrigger
                    data-testid="user-type-select"
                    aria-label="Select user type"
                    className="w-full h-12"
                  >
                    <SelectValue placeholder="Select user type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="patient">Patient</SelectItem>
                    <SelectItem value="doctor">Doctor</SelectItem>
                    <SelectItem value="admin">Administrator</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Email Input */}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-semibold">
                  Email address
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="name@example.com"
                  autoComplete="username webauthn"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12"
                  disabled={isSubmitting}
                />
              </div>

              {/* Password Input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-sm font-semibold">
                    Password
                  </Label>
                  <Link
                    to="/forgot-password"
                    className="text-xs text-[{{BRAND_PRIMARY_COLOR}}] hover:underline font-semibold"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12"
                  disabled={isSubmitting}
                />
              </div>

              {/* Login Button */}
              <Button
                type="submit"
                className="w-full bg-[{{BRAND_PRIMARY_COLOR}}] hover:bg-[{{BRAND_PRIMARY_COLOR}}]/90 text-white font-semibold h-12 text-base"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Signing in..." : "Sign in"}
              </Button>

              {/* OAuth Divider */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">
                    Or continue with
                  </span>
                </div>
              </div>

              {/* OAuth Buttons */}
              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-12"
                  onClick={handleGoogleSignIn}
                  disabled={isSubmitting || isGoogleLoading || isAppleLoading}
                >
                  {isGoogleLoading ? (
                    <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                        <path
                          fill="currentColor"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="currentColor"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="currentColor"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="currentColor"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      Google
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-12"
                  onClick={handleAppleSignIn}
                  disabled={isSubmitting || isGoogleLoading || isAppleLoading}
                >
                  {isAppleLoading ? (
                    <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                        <path
                          fill="currentColor"
                          d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.53 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"
                        />
                      </svg>
                      Apple
                    </>
                  )}
                </Button>
              </div>

              {/* Demo Login Button - Only visible in non-production */}
              {import.meta.env.DEV && (
                <>
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-border" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-card px-2 text-muted-foreground">
                        or
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-12"
                    onClick={handleDemoLogin}
                    disabled={isSubmitting}
                  >
                    Quick Demo Login
                  </Button>
                </>
              )}

              {/* Register Link */}
              <div className="text-center">
                <span className="text-sm text-muted-foreground">
                  Don't have an account?{" "}
                </span>
                <Link
                  to="/register"
                  className="text-sm text-[{{BRAND_PRIMARY_COLOR}}] hover:underline font-semibold"
                >
                  Register here
                </Link>
              </div>
            </form>
          </CardContent>

          <CardFooter className="flex-col gap-3 pt-2 pb-6 px-6">
            <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
              <span>SSL Secured</span>
              <div className="w-px h-4 bg-border" />
              <span>GDPR Compliant</span>
            </div>
            <Link
              to="/terms"
              className="text-xs text-muted-foreground hover:text-[{{BRAND_PRIMARY_COLOR}}] hover:underline"
            >
              Privacy Policy & Terms
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
