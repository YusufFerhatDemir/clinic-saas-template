import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { SharedLayout } from "@/components/layouts/SharedLayout";
import {
  LayoutDashboard,
  Users,
  User,
  Calendar,
  ClipboardList,
  Video,
  FileText,
  Pill,
  Settings,
  MessageCircle,
  Headphones,
} from "lucide-react";
import type { NavItem } from "@/types/layout";

// IDs of nav items that require active (approved) doctor status
const RESTRICTED_NAV_IDS = new Set([
  "patients",
  "calendar",
  "appointments",
  "video",
  "notes",
  "messages",
  "prescriptions",
]);

const baseNavItems: NavItem[] = [
  {
    id: "dashboard",
    path: "/doctor/dashboard",
    icon: LayoutDashboard,
    labelKey: "doctor.dashboard",
  },
  {
    id: "patients",
    path: "/doctor/patients",
    icon: Users,
    labelKey: "doctor.myPatients",
  },
  {
    id: "calendar",
    path: "/doctor/calendar",
    icon: Calendar,
    labelKey: "doctor.calendar",
  },
  {
    id: "appointments",
    path: "/doctor/appointments",
    icon: ClipboardList,
    labelKey: "doctor.appointmentRequests",
  },
  {
    id: "video",
    path: "/doctor/video",
    icon: Video,
    labelKey: "doctor.videoConsultations",
  },
  {
    id: "notes",
    path: "/doctor/notes",
    icon: FileText,
    labelKey: "doctor.clinicalNotes",
  },
  {
    id: "messages",
    path: "/doctor/messages",
    icon: MessageCircle,
    labelKey: "communication.title",
  },
  {
    id: "prescriptions",
    path: "/doctor/prescriptions",
    icon: Pill,
    labelKey: "doctor.prescriptions",
  },
  {
    id: "support",
    path: "/doctor/support",
    icon: Headphones,
    labelKey: "doctor.support",
  },
  {
    id: "profile",
    path: "/doctor/profile",
    icon: User,
    labelKey: "nav.profile",
  },
  {
    id: "settings",
    path: "/doctor/settings",
    icon: Settings,
    labelKey: "doctor.settings",
  },
];

function getNavItems(isActive: boolean, disabledTooltip: string): NavItem[] {
  if (isActive) return baseNavItems;
  return baseNavItems.map((item) =>
    RESTRICTED_NAV_IDS.has(item.id)
      ? { ...item, disabled: true, disabledTooltip }
      : item,
  );
}

export function DoctorLayout() {
  const navigate = useNavigate();
  const { user, doctorProfile, signOut } = useAuth();
  const { t } = useLanguage();
  const [pendingCount] = useState<number>(0);
  const isDoctorActive = user?.status === "active";
  const navItems = getNavItems(isDoctorActive, t("license.uploadRequired"));

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  const getInitials = () => {
    if (doctorProfile) {
      const first = doctorProfile.first_name?.[0] || "";
      const last = doctorProfile.last_name?.[0] || "";
      const initials = `${first}${last}`.toUpperCase();
      return initials || user?.email?.[0].toUpperCase() || "D";
    }
    return user?.email?.[0].toUpperCase() || "D";
  };

  const getDisplayName = () => {
    if (doctorProfile) {
      return (
        `${doctorProfile.title || "Dr."} ${doctorProfile.first_name || ""} ${doctorProfile.last_name || ""}`.trim() ||
        user?.email ||
        "Doctor"
      );
    }
    return user?.email || "Doctor";
  };

  return (
    <SharedLayout
      portalLabel={t("nav.doctorPortal")}
      navItems={navItems}
      badgeConfig={{ counts: { appointments: pendingCount } }}
      userDisplay={{
        displayName: getDisplayName(),
        email: user?.email || "",
        initials: getInitials(),
        avatarUrl: doctorProfile?.avatar_url || undefined,
      }}
      headerConfig={{
        title: `${t("header.welcomeBack")}, ${doctorProfile?.title || "Dr."} ${doctorProfile?.last_name || "Doctor"}`,
        subtitle: t("doctor.dashboard"),
      }}
      profilePath="/doctor/profile"
      settingsPath="/doctor/settings"
      onSignOut={handleSignOut}
    />
  );
}
