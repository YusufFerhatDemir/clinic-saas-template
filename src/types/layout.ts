import type { LucideIcon } from "lucide-react";

export interface NavItem {
  id: string;
  path: string;
  icon: LucideIcon;
  labelKey: string;
  tourId?: string;
  disabled?: boolean;
  disabledTooltip?: string;
}

export interface UserDisplayConfig {
  displayName: string;
  email: string;
  initials: string;
  avatarUrl?: string;
  avatarGradient?: string;
}

export interface HeaderConfig {
  title: string;
  subtitle: string;
  showBrandBar?: boolean;
}

export interface NotificationConfig {
  extraItems?: Array<{
    id: string;
    title: string;
    subtitle: string;
    onClick: () => void;
  }>;
  extraCount?: number;
  onExtraItemDismiss?: (id: string) => void;
  onClearExtras?: () => void;
}

export interface SharedLayoutProps {
  portalLabel: string;
  navItems: NavItem[];
  badgeConfig?: { counts: Record<string, number> };
  userDisplay: UserDisplayConfig;
  headerConfig: HeaderConfig;
  notificationConfig?: NotificationConfig;
  profilePath: string;
  settingsPath: string;
  portalSlot?: React.ReactNode;
  onSignOut: () => void;
  /** Active route matching: "exact" (Patient/Doctor) or "startsWith" (Admin) */
  activeMatchMode?: "exact" | "startsWith";
  children?: React.ReactNode;
}
