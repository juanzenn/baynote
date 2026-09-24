"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { ShellClock } from "@/components/shell-clock";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string };

export function buildPrimaryNav(isOwner: boolean): NavItem[] {
  const items: NavItem[] = [
    { href: routes.home, label: copy.nav.home },
    { href: routes.customers, label: copy.nav.customers },
    { href: routes.vehicles, label: copy.nav.vehicles },
    { href: routes.works, label: copy.nav.jobs },
  ];
  if (isOwner) {
    items.push({
      href: routes.liquidations,
      label: copy.nav.liquidations,
    });
  }
  items.push({ href: routes.settings, label: copy.nav.settings });
  return items;
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function ShellPrimaryNav({
  isOwner,
  variant,
}: {
  isOwner: boolean;
  variant: "desktop" | "mobile";
}) {
  const items = buildPrimaryNav(isOwner);

  if (variant === "desktop") {
    return (
      <nav className="hidden md:block">
        <ul className="flex items-center gap-1">
          {items.map((item) => (
            <li key={item.href}>
              <NavBox {...item} className="px-3 py-1.5 tracking-[0.1em]" />
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  return (
    <ul
      className={cn(
        "grid gap-1",
        isOwner ? "grid-cols-6" : "grid-cols-5",
      )}
    >
      {items.map((item) => (
        <li key={item.href}>
          <NavBox
            {...item}
            className="w-full justify-center px-1.5 py-2 tracking-[0.08em]"
          />
        </li>
      ))}
    </ul>
  );
}

/**
 * Chrome is sync. Workshop name and nav are slots so the layout can Suspense
 * profile without blocking page children (Inicio shell paints immediately).
 */
export function AppShell({
  workshopName,
  desktopNav,
  mobileNav,
  children,
}: {
  workshopName: ReactNode;
  desktopNav: ReactNode;
  mobileNav: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden border-border bg-background md:m-3 md:h-[calc(100dvh-1.5rem)] md:border print:m-0 print:h-auto print:overflow-visible print:border-0">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-1.5 print:hidden md:hidden">
        <ShellClock
          show="time"
          className="numeric text-[11px] text-muted-foreground"
        />
        <ShellClock
          show="shortDate"
          className="numeric text-[11px] text-muted-foreground"
        />
      </div>

      <header className="shrink-0 border-b border-border print:hidden">
        <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-5">
          <Brand workshopName={workshopName} />
          {desktopNav}
          <div className="flex shrink-0 items-center gap-3">
            <ShellClock className="numeric hidden text-[11px] text-muted-foreground lg:inline" />
            <Button asChild className="hidden h-8 md:inline-flex">
              <Link href={routes.addWork}>
                <Plus className="size-3.5" />
                {copy.nav.addWork}
              </Link>
            </Button>
            <Button asChild size="icon" className="md:hidden">
              <Link href={routes.addWork}>
                <Plus className="size-4" />
                <span className="sr-only">{copy.nav.addWork}</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-5 md:py-6 print:overflow-visible print:px-0 print:py-0">
        {children}
      </main>

      <nav className="shrink-0 border-t border-border bg-background p-2 print:hidden md:hidden">
        {mobileNav}
      </nav>
    </div>
  );
}

function Brand({ workshopName }: { workshopName: ReactNode }) {
  return (
    <Link href={routes.home} className="flex min-w-0 items-baseline gap-2">
      <span className="font-display text-base uppercase tracking-[0.12em] md:text-lg">
        {copy.appName}
      </span>
      <span className="numeric hidden truncate text-[11px] uppercase tracking-[0.06em] text-muted-foreground sm:inline">
        / {workshopName}
      </span>
    </Link>
  );
}

function NavBox({
  href,
  label,
  className,
}: {
  href: string;
  label: string;
  className?: string;
}) {
  const pathname = usePathname();
  const active = isActive(pathname, href);

  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center text-[10px] font-bold uppercase transition-colors",
        active
          ? "bg-foreground text-background"
          : "text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      {label}
    </Link>
  );
}
