import { useLanguage } from "@/contexts/LanguageContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Globe } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { NotificationDropdown } from "@/components/ui/NotificationDropdown";
import { MobileProfileDropdown } from "@/components/ui/MobileProfileDropdown";
import type { Language } from "@/contexts/LanguageContext";
import type {
  UserDisplayConfig,
  HeaderConfig,
  NotificationConfig,
} from "@/types/layout";

interface HeaderBarProps {
  userDisplay: UserDisplayConfig;
  headerConfig: HeaderConfig;
  notificationConfig?: NotificationConfig;
  profilePath: string;
  settingsPath: string;
  onSignOut: () => void;
}

export function HeaderBar({
  userDisplay,
  headerConfig,
  notificationConfig,
  profilePath,
  settingsPath,
  onSignOut,
}: HeaderBarProps) {
  const { language: currentLanguage, setLanguage, t } = useLanguage();

  const avatarGradient =
    userDisplay.avatarGradient ||
    "bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-primary-light)]";

  return (
    <>
      {/* Mobile Header */}
      <div className="lg:hidden flex items-center justify-between p-3 bg-white dark:bg-card border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          <SidebarTrigger className="text-sidebar-primary hover:bg-sidebar-accent p-2 size-auto" />
          {/* TODO: Replace with your Logo component */}
          <span className="text-lg font-bold text-sidebar-primary">
            {"{{CLINIC_NAME}}"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={currentLanguage}
            onValueChange={(value: Language) => setLanguage(value)}
          >
            <SelectTrigger className="w-20 h-8 px-2 gap-1.5 border-sidebar-border text-xs">
              <Globe className="w-3 h-3 text-sidebar-primary shrink-0" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">EN</SelectItem>
              {/* Add more languages as needed:
              <SelectItem value="de">DE</SelectItem>
              <SelectItem value="es">ES</SelectItem>
              */}
            </SelectContent>
          </Select>

          <ThemeToggle />

          <NotificationDropdown
            extraItems={notificationConfig?.extraItems}
            extraCount={notificationConfig?.extraCount}
            onExtraItemDismiss={notificationConfig?.onExtraItemDismiss}
            onClearExtras={notificationConfig?.onClearExtras}
          />

          <MobileProfileDropdown
            avatarUrl={userDisplay.avatarUrl}
            initials={userDisplay.initials}
            displayName={userDisplay.displayName}
            email={userDisplay.email}
            profilePath={profilePath}
            settingsPath={settingsPath}
            settingsLabel={t("nav.settings")}
            logoutLabel={t("header.logout")}
            onSignOut={onSignOut}
            avatarGradient={avatarGradient}
          />
        </div>
      </div>

      {/* Desktop Header */}
      <header className="hidden lg:flex bg-white/95 dark:bg-card/95 backdrop-blur-sm border-b border-sidebar-border px-8 py-4 items-center justify-between">
        <div className="flex items-center gap-4">
          {headerConfig.showBrandBar && (
            <div className="w-1 h-12 bg-sidebar-primary rounded-full" />
          )}
          <div>
            <p className="text-xl font-semibold text-sidebar-foreground">
              {headerConfig.title}
            </p>
            <p className="text-sm text-muted-foreground">
              {headerConfig.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <ThemeToggle />

          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-sidebar-primary" />
            <Select
              value={currentLanguage}
              onValueChange={(value: Language) => setLanguage(value)}
            >
              <SelectTrigger className="w-20 border-sidebar-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">EN</SelectItem>
                {/* Add more languages as needed */}
              </SelectContent>
            </Select>
          </div>

          <NotificationDropdown
            extraItems={notificationConfig?.extraItems}
            extraCount={notificationConfig?.extraCount}
            onExtraItemDismiss={notificationConfig?.onExtraItemDismiss}
            onClearExtras={notificationConfig?.onClearExtras}
          />
        </div>
      </header>
    </>
  );
}
