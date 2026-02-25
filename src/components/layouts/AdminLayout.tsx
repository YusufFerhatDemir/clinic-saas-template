import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { SharedLayout } from "@/components/layouts/SharedLayout";
import {
  LayoutDashboard,
  Users,
  User,
  UserCheck,
  ShieldCheck,
  DollarSign,
  FileText,
  Settings,
  HeadphonesIcon,
  Megaphone,
  MapPin,
  DatabaseZap,
  AlertTriangle,
  Eye,
} from "lucide-react";
import type { NavItem } from "@/types/layout";

const navItems: NavItem[] = [
  {
    id: "dashboard",
    path: "/admin/dashboard",
    icon: LayoutDashboard,
    labelKey: "admin.dashboard",
  },
  {
    id: "users",
    path: "/admin/users",
    icon: Users,
    labelKey: "admin.userManagement",
  },
  {
    id: "approvals",
    path: "/admin/doctor-approval",
    icon: UserCheck,
    labelKey: "admin.doctorApprovals",
  },
  {
    id: "admin-approvals",
    path: "/admin/admin-approvals",
    icon: ShieldCheck,
    labelKey: "admin.adminApprovals",
  },
  {
    id: "financial",
    path: "/admin/financial",
    icon: DollarSign,
    labelKey: "admin.financial",
  },
  {
    id: "locations",
    path: "/admin/locations",
    icon: MapPin,
    labelKey: "admin.locations",
  },
  {
    id: "audit",
    path: "/admin/audit",
    icon: FileText,
    labelKey: "admin.auditLog",
  },
  {
    id: "phi-access",
    path: "/admin/phi-access",
    icon: Eye,
    labelKey: "admin.phiAccessLog",
  },
  {
    id: "support",
    path: "/admin/support",
    icon: HeadphonesIcon,
    labelKey: "admin.supportTickets",
  },
  {
    id: "content",
    path: "/admin/content",
    icon: Megaphone,
    labelKey: "admin.content",
  },
  {
    id: "data-retention",
    path: "/admin/data-retention",
    icon: DatabaseZap,
    labelKey: "admin.dataRetention",
  },
  {
    id: "webhook-issues",
    path: "/admin/webhook-issues",
    icon: AlertTriangle,
    labelKey: "admin.webhookIssues",
  },
  {
    id: "profile",
    path: "/admin/profile",
    icon: User,
    labelKey: "nav.profile",
  },
  {
    id: "settings",
    path: "/admin/settings",
    icon: Settings,
    labelKey: "admin.settings",
  },
];

const ADMIN_DISMISSED_KEY = "admin-notification-dismissed";

function loadDismissed(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(ADMIN_DISMISSED_KEY) || "{}");
  } catch {
    return {};
  }
}

export function AdminLayout() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { t } = useLanguage();
  const [pendingDoctorsCount, setPendingDoctorsCount] = useState(0);
  const [openTicketsCount, setOpenTicketsCount] = useState(0);
  const [dismissedCounts, setDismissedCounts] =
    useState<Record<string, number>>(loadDismissed);

  // TODO: Fetch badge counts from your admin/support services
  // useEffect(() => { ... fetchBadgeCounts ... }, []);

  const effectivePending = Math.max(
    0,
    pendingDoctorsCount - (dismissedCounts["pending-doctors"] || 0),
  );
  const effectiveTickets = Math.max(
    0,
    openTicketsCount - (dismissedCounts["open-tickets"] || 0),
  );
  const totalNotifications = effectivePending + effectiveTickets;

  const handleExtraItemDismiss = useCallback(
    (id: string) => {
      const currentCounts: Record<string, number> = {
        "pending-doctors": pendingDoctorsCount,
        "open-tickets": openTicketsCount,
      };
      setDismissedCounts((prev) => {
        const next = { ...prev, [id]: currentCounts[id] || 0 };
        localStorage.setItem(ADMIN_DISMISSED_KEY, JSON.stringify(next));
        return next;
      });
    },
    [pendingDoctorsCount, openTicketsCount],
  );

  const handleClearExtras = useCallback(() => {
    const next: Record<string, number> = {
      "pending-doctors": pendingDoctorsCount,
      "open-tickets": openTicketsCount,
    };
    setDismissedCounts(next);
    localStorage.setItem(ADMIN_DISMISSED_KEY, JSON.stringify(next));
  }, [pendingDoctorsCount, openTicketsCount]);

  const adminExtraItems = [
    ...(pendingDoctorsCount > 0
      ? [
          {
            id: "pending-doctors",
            title: t("admin.doctorApprovals"),
            subtitle: `${pendingDoctorsCount} ${t("admin.pending")}`,
            onClick: () => navigate("/admin/doctor-approval"),
          },
        ]
      : []),
    ...(openTicketsCount > 0
      ? [
          {
            id: "open-tickets",
            title: t("admin.supportTickets"),
            subtitle: `${openTicketsCount} ${t("admin.openTickets")}`,
            onClick: () => navigate("/admin/support"),
          },
        ]
      : []),
  ];

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  const getInitials = () => {
    return user?.email?.[0].toUpperCase() || "A";
  };

  return (
    <SharedLayout
      portalLabel={t("nav.adminPortal")}
      navItems={navItems}
      badgeConfig={{
        counts: { approvals: pendingDoctorsCount, support: openTicketsCount },
      }}
      userDisplay={{
        displayName: "Administrator",
        email: user?.email || "",
        initials: getInitials(),
        avatarGradient: "bg-gradient-to-br from-[var(--brand-primary-dark)] to-[var(--brand-primary)]",
      }}
      headerConfig={{
        title: t("admin.dashboard"),
        subtitle: t("admin.userManagement"),
      }}
      notificationConfig={{
        extraItems: adminExtraItems,
        extraCount: totalNotifications,
        onExtraItemDismiss: handleExtraItemDismiss,
        onClearExtras: handleClearExtras,
      }}
      profilePath="/admin/profile"
      settingsPath="/admin/settings"
      onSignOut={handleSignOut}
      activeMatchMode="startsWith"
    />
  );
}
