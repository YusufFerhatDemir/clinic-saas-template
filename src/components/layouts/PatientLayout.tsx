import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useNavigate } from "react-router";
import { SharedLayout } from "@/components/layouts/SharedLayout";
import {
  LayoutDashboard,
  User,
  Stethoscope,
  Heart,
  CreditCard,
  Calendar,
  MessageSquare,
  FileText,
  Headphones,
  Settings,
} from "lucide-react";
import type { NavItem } from "@/types/layout";

const navItems: NavItem[] = [
  {
    id: "dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
    labelKey: "nav.dashboard",
  },
  {
    id: "profile",
    path: "/profile",
    icon: User,
    labelKey: "nav.profile",
  },
  {
    id: "treatments",
    path: "/treatments",
    icon: Stethoscope,
    labelKey: "nav.treatments",
  },
  {
    id: "vitals",
    path: "/vitals",
    icon: Heart,
    labelKey: "nav.vitals",
  },
  {
    id: "payments",
    path: "/payments",
    icon: CreditCard,
    labelKey: "nav.payments",
  },
  {
    id: "appointments",
    path: "/appointments",
    icon: Calendar,
    labelKey: "nav.appointments",
  },
  {
    id: "communication",
    path: "/communication",
    icon: MessageSquare,
    labelKey: "nav.communication",
  },
  {
    id: "legal",
    path: "/legal",
    icon: FileText,
    labelKey: "nav.legal",
  },
  {
    id: "support",
    path: "/support",
    icon: Headphones,
    labelKey: "nav.support",
  },
  {
    id: "settings",
    path: "/settings",
    icon: Settings,
    labelKey: "nav.settings",
  },
];

export function PatientLayout() {
  const navigate = useNavigate();
  const { user, patientProfile, signOut } = useAuth();
  const { t } = useLanguage();

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  const getInitials = () => {
    if (patientProfile) {
      const first = patientProfile.first_name?.[0] || "";
      const last = patientProfile.last_name?.[0] || "";
      const initials = `${first}${last}`.toUpperCase();
      return initials || user?.email?.[0].toUpperCase() || "U";
    }
    return user?.email?.[0].toUpperCase() || "U";
  };

  const getDisplayName = () => {
    if (patientProfile) {
      return (
        `${patientProfile.first_name || ""} ${patientProfile.last_name || ""}`.trim() ||
        user?.email ||
        "User"
      );
    }
    return user?.email || "User";
  };

  return (
    <SharedLayout
      portalLabel={t("nav.patientPortal")}
      navItems={navItems}
      userDisplay={{
        displayName: getDisplayName(),
        email: user?.email || "",
        initials: getInitials(),
        avatarUrl: patientProfile?.avatar_url || undefined,
      }}
      headerConfig={{
        title: `${t("header.welcomeBack")}, ${patientProfile?.first_name || "Patient"}`,
        subtitle: t("header.subtitle"),
        showBrandBar: true,
      }}
      profilePath="/profile"
      settingsPath="/settings"
      onSignOut={handleSignOut}
    />
  );
}
