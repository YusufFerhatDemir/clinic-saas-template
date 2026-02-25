import { Outlet, useNavigate, useLocation } from "react-router";
import { useLanguage } from "@/contexts/LanguageContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarInset,
  useSidebar,
} from "@/components/ui/sidebar";
import { ChevronRight, LogOut } from "lucide-react";
import { HeaderBar } from "./HeaderBar";
import { useIdleTimeout } from "@/hooks/useIdleTimeout";
import { IdleTimeoutDialog } from "@/components/ui/idle-timeout-dialog";
import type { SharedLayoutProps } from "@/types/layout";

function SidebarNav({
  navItems,
  badgeConfig,
  activeMatchMode = "exact",
}: Pick<SharedLayoutProps, "navItems" | "badgeConfig" | "activeMatchMode">) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLanguage();
  const { setOpenMobile, isMobile } = useSidebar();

  const handleNavClick = (path: string) => {
    navigate(path);
    if (isMobile) setOpenMobile(false);
  };

  return (
    <SidebarMenu className="gap-1">
      {navItems.map((item) => {
        const isActive =
          activeMatchMode === "startsWith"
            ? location.pathname === item.path ||
              location.pathname.startsWith(item.path + "/")
            : location.pathname === item.path;
        const Icon = item.icon;
        const badgeCount = badgeConfig?.counts[item.id] || 0;

        if (item.disabled) {
          return (
            <SidebarMenuItem key={item.id}>
              <SidebarMenuButton
                className="text-muted-foreground/50 cursor-not-allowed h-auto py-3 px-4 rounded-xl"
                title={item.disabledTooltip}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="text-sm">{t(item.labelKey)}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        }

        return (
          <SidebarMenuItem key={item.id}>
            <SidebarMenuButton
              isActive={isActive}
              onClick={() => handleNavClick(item.path)}
              className={
                isActive
                  ? "bg-sidebar-primary text-white shadow-lg translate-x-1 hover:bg-sidebar-primary hover:text-white h-auto py-3 px-4 rounded-xl"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-primary h-auto py-3 px-4 rounded-xl"
              }
              {...(item.tourId ? { "data-tour": item.tourId } : {})}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-sm">{t(item.labelKey)}</span>
              {badgeCount > 0 && (
                <Badge className="ml-auto bg-red-500 text-white text-xs">
                  {badgeCount}
                </Badge>
              )}
              {isActive && badgeCount === 0 && (
                <ChevronRight className="w-4 h-4 ml-auto" />
              )}
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

function SidebarUserInfo({
  userDisplay,
  profilePath,
  onSignOut,
}: Pick<SharedLayoutProps, "userDisplay" | "profilePath" | "onSignOut">) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { setOpenMobile, isMobile } = useSidebar();

  const avatarGradient =
    userDisplay.avatarGradient ||
    "bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-primary-light)]";

  const handleProfileClick = () => {
    navigate(profilePath);
    if (isMobile) setOpenMobile(false);
  };

  return (
    <div className="p-4 border-t border-sidebar-border">
      <div
        className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-card cursor-pointer hover:bg-sidebar-accent transition-colors duration-200 group"
        onClick={handleProfileClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") handleProfileClick();
        }}
      >
        <Avatar className="h-10 w-10 border-2 border-sidebar-primary/20">
          {userDisplay.avatarUrl && <AvatarImage src={userDisplay.avatarUrl} />}
          <AvatarFallback className={`${avatarGradient} text-white`}>
            {userDisplay.initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-sidebar-foreground truncate">
            {userDisplay.displayName}
          </p>
          <p className="text-xs text-muted-foreground truncate">
            {userDisplay.email}
          </p>
        </div>
        <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
      </div>
      <Button
        variant="ghost"
        className="w-full mt-3 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
        onClick={onSignOut}
        aria-label={t("header.logout")}
      >
        <LogOut className="w-4 h-4 mr-2" />
        {t("header.logout")}
      </Button>
    </div>
  );
}

export function SharedLayout({
  portalLabel,
  navItems,
  badgeConfig,
  userDisplay,
  headerConfig,
  notificationConfig,
  profilePath,
  settingsPath,
  portalSlot,
  onSignOut,
  activeMatchMode = "exact",
  children,
}: SharedLayoutProps) {
  const { showWarning, remainingSeconds, dismissWarning } = useIdleTimeout({
    onTimeout: onSignOut,
  });

  return (
    <SidebarProvider>
      <Sidebar
        collapsible="offcanvas"
        className="border-r border-sidebar-border"
      >
        {/* Logo / Brand */}
        <SidebarHeader className="p-4 lg:px-6 lg:pt-8 lg:pb-6 border-b border-sidebar-border gap-0">
          {/* TODO: Replace with your Logo component */}
          <div className="h-12 w-auto self-start mb-2 lg:h-28 flex items-center">
            <span className="text-2xl font-bold text-sidebar-primary">
              {"{{CLINIC_NAME}}"}
            </span>
          </div>
          <p className="text-xs lg:text-base font-medium tracking-wider text-muted-foreground/80">
            {portalLabel}
          </p>
        </SidebarHeader>

        {/* Portal-specific slot (EmergencyToggle, SystemStatus, etc.) */}
        {portalSlot}

        {/* Navigation */}
        <SidebarContent className="px-4 py-6 overflow-y-auto">
          <SidebarNav
            navItems={navItems}
            badgeConfig={badgeConfig}
            activeMatchMode={activeMatchMode}
          />
        </SidebarContent>

        {/* User Info -- desktop only; mobile uses MobileProfileDropdown in header */}
        <SidebarFooter className="hidden lg:block p-0 pb-[env(safe-area-inset-bottom)]">
          <SidebarUserInfo
            userDisplay={userDisplay}
            profilePath={profilePath}
            onSignOut={onSignOut}
          />
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0">
        <HeaderBar
          userDisplay={userDisplay}
          headerConfig={headerConfig}
          notificationConfig={notificationConfig}
          profilePath={profilePath}
          settingsPath={settingsPath}
          onSignOut={onSignOut}
        />

        <main className="flex-1 p-4 lg:p-6 overflow-y-auto overflow-x-hidden min-w-0">
          <Outlet />
        </main>
      </SidebarInset>

      {/* Extra content like OnboardingScreen, OnboardingTour */}
      {children}

      <IdleTimeoutDialog
        open={showWarning}
        remainingSeconds={remainingSeconds}
        onStayLoggedIn={dismissWarning}
        onLogout={onSignOut}
      />
    </SidebarProvider>
  );
}
