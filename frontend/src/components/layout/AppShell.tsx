import { useEffect } from "react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ChartBar,
  ClockCounterClockwise,
  FileCsv,
  Globe,
  Moon,
  Package,
  Scales,
  ShieldCheck,
  Sun,
  UsersThree,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { useHealthQuery } from "@/hooks/useShipGuardQueries";
import { useTheme } from "@/hooks/useTheme";
import { useLanguage } from "@/i18n/LanguageContext";
import { cn } from "@/lib/cn";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const location = useLocation();
  const { lang, toggleLang, t } = useLanguage();
  const { resolvedTheme, toggleTheme } = useTheme();
  const health = useHealthQuery();

  const navItems = [
    { to: "/", label: t.nav.predict, Icon: Package },
    { to: "/batch", label: t.nav.batch, Icon: FileCsv },
    { to: "/history", label: t.nav.history, Icon: ClockCounterClockwise },
    { to: "/eda", label: t.nav.eda, Icon: ChartBar },
    { to: "/evaluation", label: t.nav.evaluation, Icon: Scales },
    { to: "/team", label: t.nav.team, Icon: UsersThree },
  ] as const;

  const isRouteActive = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  const activeNav = navItems.find((item) => isRouteActive(item.to)) ?? navItems[0];

  useEffect(() => {
    document.title = `${activeNav.label} | ${t.meta.appName}`;
  }, [activeNav.label, t.meta.appName]);

  const apiLabel = health.isLoading
    ? t.meta.apiStatusChecking
    : health.isError
      ? t.meta.apiStatusOffline
      : t.meta.apiStatusOnline;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--background)] text-[var(--foreground)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[4px] focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[var(--primary-foreground)]"
      >
        {t.meta.skipToContent}
      </a>

      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--card)]">
        <Container className="flex min-h-[60px] items-center justify-between gap-2 lg:gap-3">
          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-2 lg:gap-2.5 text-[var(--foreground)] no-underline"
          >
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] bg-[var(--primary)] text-[var(--primary-foreground)]">
              <ShieldCheck size={19} weight="bold" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-[var(--font-display)] text-sm lg:text-base font-bold tracking-tight whitespace-nowrap">
                {t.meta.appName}
              </span>
              <span className="font-mono-data mt-0.5 text-[10px] uppercase tracking-wider text-[var(--muted-foreground)] whitespace-nowrap">
                suva.web.id
              </span>
            </span>
          </Link>

          <nav aria-label={t.nav.primaryLabel} className="hidden md:flex min-w-0 items-center gap-0.5 lg:gap-1">
            {navItems.map(({ to, label, Icon }) => {
              const active = isRouteActive(to);
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1 lg:gap-2 rounded-[4px] px-1.5 lg:px-3 text-xs lg:text-sm leading-none whitespace-nowrap transition-colors no-underline",
                    active
                      ? "font-bold text-[var(--primary)]"
                      : "font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]",
                  )}
                >
                  <Icon
                    size={15}
                    weight={active ? "bold" : "regular"}
                    className="shrink-0 lg:w-[17px] lg:h-[17px]"
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={toggleLang}
              aria-label={t.meta.switchLanguageLabel}
              leftIcon={<Globe size={15} weight="bold" aria-hidden="true" />}
              className="font-mono-data uppercase"
            >
              <span key={lang} className="sg-icon-swap">
                {lang}
              </span>
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label={
                resolvedTheme === "dark" ? t.meta.switchToLight : t.meta.switchToDark
              }
            >
              <span key={resolvedTheme} className="sg-icon-swap">
                {resolvedTheme === "dark" ? (
                  <Sun size={17} weight="bold" aria-hidden="true" />
                ) : (
                  <Moon size={17} weight="bold" aria-hidden="true" />
                )}
              </span>
            </Button>
          </div>
        </Container>
      </header>

      <main
        id="main-content"
        className="flex-1 py-6 sm:py-8 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10"
      >
        <Container>{children}</Container>
      </main>

      <footer className="hidden md:block border-t border-[var(--border)] bg-[var(--card)] py-4 text-xs text-[var(--muted-foreground)]">
        <Container className="flex flex-wrap items-center justify-between gap-2">
          <span>{t.meta.footerLine}</span>
          <span className="inline-flex items-center gap-2 font-mono-data">
            <span
              className={cn(
                "inline-block h-2 w-2 rounded-[2px]",
                health.isError
                  ? "bg-[var(--risk-high)]"
                  : health.isLoading
                    ? "bg-[var(--risk-med)]"
                    : "bg-[var(--risk-low)]",
              )}
              aria-hidden="true"
            />
            <span>{apiLabel}</span>
            <span aria-hidden="true">|</span>
            <span>api.suva.web.id/v1</span>
          </span>
        </Container>
      </footer>

      <nav
        aria-label={t.nav.mobileLabel}
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-[var(--border-strong)] bg-[var(--card)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {navItems.map(({ to, label, Icon }) => {
          const active = isRouteActive(to);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[54px] flex-col items-center justify-center gap-1 px-0.5 py-1.5 text-center text-[10px] leading-none transition-colors duration-150 no-underline",
                active
                  ? "font-bold text-[var(--primary)]"
                  : "font-medium text-[var(--muted-foreground)]",
              )}
            >
              <Icon
                size={18}
                weight={active ? "bold" : "regular"}
                className="shrink-0"
                aria-hidden="true"
              />
              <span className="truncate max-w-full">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
