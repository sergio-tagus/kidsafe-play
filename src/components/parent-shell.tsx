import { Link, useRouterState } from "@tanstack/react-router";
import { type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { LanguageSwitcher } from "./language-switcher";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, Users, ListChecks, LogOut, ArrowLeft, Tags, History, HelpCircle, PlayCircle, RotateCcw, Link2 } from "lucide-react";
import { ScreenTimeAlertsBadge } from "./screen-time-alerts";
import { ParentUnlockGuard } from "./parent-unlock-guard";
import { useFamilyMe } from "@/hooks/use-family";
import { OnboardingTour, openOnboardingTour } from "./onboarding-tour";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { resetOnboarding } from "@/lib/onboarding.functions";
import { getParentUnlockStatus } from "@/lib/pin.functions";

export function ParentShell({ children }: { children: ReactNode }) {
  const { t, lang } = useI18n();
  const familyLabel = lang === "en" ? "Family adults" : lang === "pt" ? "Adultos da família" : "Adultos de la familia";
  const family = useFamilyMe();
  const roleLabel = family.role === "owner"
    ? (lang === "en" ? "Account holder" : lang === "pt" ? "Titular" : "Titular")
    : family.role === "adult" ? (lang === "en" ? "Adult" : lang === "pt" ? "Adulto" : "Adulto") : null;
  const { signOut } = useSession();
  const path = useRouterState({ select: (s) => s.location.pathname });

  const qc = useQueryClient();
  const resetFn = useServerFn(resetOnboarding);
  const reset = useMutation({
    mutationFn: () => resetFn() as any,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["onboarding"] });
      openOnboardingTour({ restart: true });
    },
  });
  const unlockFn = useServerFn(getParentUnlockStatus);
  const { data: unlockStatus } = useQuery<any>({ queryKey: ["parent-unlock-status"], queryFn: () => unlockFn() as any });
  const pinLocked = !!unlockStatus?.hasPin && !unlockStatus?.unlocked;


  const nav = [
    { to: "/parent", label: t("parent.overview"), icon: LayoutDashboard, exact: true },
    { to: "/parent/children", label: t("parent.children"), icon: Users, exact: false },
    { to: "/parent/whitelist", label: t("parent.whitelist"), icon: ListChecks, exact: false },
    { to: "/parent/categories", label: t("parent.categories"), icon: Tags, exact: false },
    { to: "/parent/history", label: t("parent.history"), icon: History, exact: false },
    { to: "/parent/family", label: familyLabel, icon: Link2, exact: false },
  ];

  return (
    <div className="min-h-screen flex bg-background">
      <aside className="hidden md:flex md:w-64 md:flex-col md:sticky md:top-0 md:h-screen bg-sidebar border-r border-sidebar-border p-4">
        <Link to="/" className="flex items-center gap-2 px-2 py-3 mb-4">
          <span className="text-3xl">🦄</span>
          <div>
            <div className="font-display font-bold text-lg text-sidebar-foreground">SafeTube</div>
            <div className="text-xs text-muted-foreground">{t("parent.dashboard")}</div>
          </div>
        </Link>
        <Link to="/parent" hash="screen-time-alerts" className="self-start px-2 mb-2 text-sidebar-foreground"><ScreenTimeAlertsBadge /></Link>
        <nav className="flex-1 space-y-1">
          {nav.map((n) => {
            const active = n.exact ? path === n.to : path.startsWith(n.to);
            return (
              <Link
                key={n.to}
                to={n.to as any}
                data-tour={`nav-${n.to.split("/").pop()}`}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${active ? "bg-primary text-primary-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent"}`}
              >
                <n.icon className="w-5 h-5" /> {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 space-y-2">
          <Link to="/">
            <Button variant="outline" className="w-full rounded-xl"><ArrowLeft className="w-4 h-4 mr-1" /> {t("common.back")}</Button>
          </Link>
          <Link to="/privacy" className="block text-center text-xs text-muted-foreground hover:text-foreground underline">
            {t("privacy.title")}
          </Link>
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center gap-2 bg-background/95 backdrop-blur border-b border-border px-4 py-3">
          <Link to="/" className="md:hidden text-2xl">🦄</Link>
          <Link to="/parent" hash="screen-time-alerts" className="md:hidden"><ScreenTimeAlertsBadge /></Link>
          <div className="flex-1 min-w-0 truncate text-xs text-muted-foreground">
            {roleLabel}
          </div>
          <LanguageSwitcher />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full" aria-label={t("tour.help")}>
                <HelpCircle className="w-5 h-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel>{t("tour.help")}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => openOnboardingTour()}>
                <PlayCircle className="w-4 h-4 mr-2" /> {t("tour.helpOpen")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => reset.mutate()}>
                <RotateCcw className="w-4 h-4 mr-2" /> {t("tour.helpRestart")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="icon" className="rounded-full" onClick={() => signOut()}>
            <LogOut className="w-5 h-5" />
          </Button>
        </header>

        <div className="md:hidden border-b border-border overflow-x-auto">
          <div className="flex gap-1 p-2">
            {nav.map((n) => {
              const active = n.exact ? path === n.to : path.startsWith(n.to);
              return (
                <Link
                  key={n.to}
                  to={n.to as any}
                  className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold whitespace-nowrap ${active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  <n.icon className="w-4 h-4" /> {n.label}
                </Link>
              );
            })}
          </div>
        </div>

        {family.legacyDual && (
          <div role="alert" className="bg-amber-500/15 border-b border-amber-500/40 text-amber-200 text-sm px-4 py-2">
            {lang === "en"
              ? "This account is also SafeTube platform staff (dual identity). Create a dedicated platform account and remove this flag."
              : lang === "pt"
                ? "Esta conta também é equipa da plataforma SafeTube (dupla identidade). Crie uma conta de plataforma dedicada e retire esta marca."
                : "Esta cuenta también es personal de la plataforma SafeTube (doble identidad). Crea una cuenta de plataforma dedicada y retira esta marca."}
          </div>
        )}
        <main className="flex-1 px-4 md:px-8 py-6">{children}</main>
      </div>
      <ParentUnlockGuard />
      <OnboardingTour suspended={pinLocked} />
    </div>
  );
}
