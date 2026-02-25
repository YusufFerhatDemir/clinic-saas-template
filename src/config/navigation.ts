import {
  LayoutDashboard,
  Calendar,
  MessageSquare,
  FileText,
  CreditCard,
  User,
  Settings,
  HelpCircle,
  Users,
  ClipboardCheck,
  Shield,
  Activity,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  badge?: number;
  /** Only show if user has one of these roles */
  roles?: ("patient" | "doctor" | "admin")[];
  /** Only show if condition is true */
  condition?: boolean;
}

export const patientNavItems: NavItem[] = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "Appointments", path: "/appointments", icon: Calendar },
  { label: "Messages", path: "/messages", icon: MessageSquare },
  { label: "Documents", path: "/documents", icon: FileText },
  { label: "Payments", path: "/payments", icon: CreditCard },
  { label: "Profile", path: "/profile", icon: User },
  { label: "Settings", path: "/settings", icon: Settings },
  { label: "Support", path: "/support", icon: HelpCircle },
];

export const doctorNavItems: NavItem[] = [
  { label: "Dashboard", path: "/doctor/dashboard", icon: LayoutDashboard },
  { label: "Patients", path: "/doctor/patients", icon: Users },
  { label: "Appointments", path: "/doctor/appointments", icon: Calendar },
  { label: "Messages", path: "/doctor/messages", icon: MessageSquare },
  { label: "Prescriptions", path: "/doctor/prescriptions", icon: ClipboardCheck },
  { label: "Settings", path: "/doctor/settings", icon: Settings },
];

export const adminNavItems: NavItem[] = [
  { label: "Dashboard", path: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Users", path: "/admin/users", icon: Users },
  { label: "Doctor Approvals", path: "/admin/doctors", icon: ClipboardCheck },
  { label: "Support Tickets", path: "/admin/support", icon: HelpCircle },
  { label: "Audit Log", path: "/admin/audit-log", icon: Activity },
  { label: "PHI Access", path: "/admin/phi-access", icon: Shield },
  { label: "Settings", path: "/admin/settings", icon: Settings },
];

/**
 * Get navigation items for a given role.
 */
export function getNavItemsForRole(role: string): NavItem[] {
  switch (role) {
    case "patient":
      return patientNavItems;
    case "doctor":
      return doctorNavItems;
    case "admin":
      return adminNavItems;
    default:
      return [];
  }
}
