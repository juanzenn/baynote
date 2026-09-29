"use client";

import {
  Car,
  ClipboardList,
  Home,
  Menu,
  Plus,
  Settings,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { ShellClock } from "@/components/shell-clock";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { copy } from "@/lib/copy";
import {
  flattenShellNav,
  isMobileMenuActive,
  isNavHrefActive,
  mobileMenuEntries,
  mobilePrimaryLinks,
  type ShellNavEntry,
  type ShellNavLink,
  type ShellNavSection,
} from "@/lib/shell-nav";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const NAV_ICONS: Record<string, LucideIcon> = {
  home: Home,
  customers: Users,
  vehicles: Car,
  jobs: ClipboardList,
  finances: Wallet,
  settings: Settings,
  liquidations: Wallet,
};

export function ShellDesktopNav({ entries }: { entries: ShellNavEntry[] }) {
  const items = flattenShellNav(entries);

  return (
    <nav className="hidden md:block" aria-label={copy.nav.primaryLabel}>
      <ul className="flex items-center gap-1">
        {items.map((item) => (
          <li key={item.id}>
            <DesktopNavLink item={item} />
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function ShellMobileNav({ entries }: { entries: ShellNavEntry[] }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const primary = mobilePrimaryLinks(entries);
  const menuEntries = mobileMenuEntries(entries);
  const menuActive = isMobileMenuActive(pathname, menuEntries);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  return (
    <>
      <nav
        className="shrink-0 border-t border-border bg-background pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 print:hidden md:hidden"
        aria-label={copy.nav.primaryLabel}
      >
        <ul className="grid grid-cols-4">
          {primary.map((item) => (
            <li key={item.id} className="min-w-0">
              <MobileTabLink item={item} />
            </li>
          ))}
          <li className="min-w-0">
            <MobileTabButton
              id="more"
              label={copy.nav.more}
              icon={Menu}
              active={menuActive || menuOpen}
              pressed={menuOpen}
              ariaLabel={
                menuOpen ? copy.nav.closeMenu : copy.nav.openMenu
              }
              onClick={() => setMenuOpen((open) => !open)}
            />
          </li>
        </ul>
      </nav>

      <MobileMenuDrawer
        entries={menuEntries}
        open={menuOpen}
        onOpenChange={setMenuOpen}
      />
    </>
  );
}

export function AppShell({
  workshopName,
  navEntries,
  children,
}: {
  workshopName: string;
  navEntries: ShellNavEntry[];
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
          <ShellDesktopNav entries={navEntries} />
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

      <ShellMobileNav entries={navEntries} />
    </div>
  );
}

function Brand({ workshopName }: { workshopName: string }) {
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

function DesktopNavLink({ item }: { item: ShellNavLink }) {
  const pathname = usePathname();
  const active = isNavHrefActive(pathname, item.href);

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex items-center px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] transition-colors",
        active
          ? "bg-foreground text-background"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {item.label}
    </Link>
  );
}

function MobileTabLink({ item }: { item: ShellNavLink }) {
  const pathname = usePathname();
  const active = isNavHrefActive(pathname, item.href);
  const Icon = NAV_ICONS[item.id] ?? ClipboardList;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-14 w-full min-w-0 flex-col items-center justify-center gap-1 px-1 transition-colors",
        active
          ? "text-foreground"
          : "text-muted-foreground active:text-foreground",
      )}
    >
      <Icon
        className={cn("size-5 shrink-0", active && "stroke-[2.25]")}
        aria-hidden
      />
      <span
        className={cn(
          "max-w-full truncate text-[9px] font-bold uppercase tracking-[0.06em]",
          active && "text-foreground",
        )}
      >
        {item.label}
      </span>
      <span
        className={cn(
          "h-0.5 w-5 rounded-none transition-colors",
          active ? "bg-primary" : "bg-transparent",
        )}
        aria-hidden
      />
    </Link>
  );
}

function MobileTabButton({
  id,
  label,
  icon: Icon,
  active,
  pressed,
  ariaLabel,
  onClick,
}: {
  id: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  pressed: boolean;
  ariaLabel: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-nav-id={id}
      aria-label={ariaLabel}
      aria-expanded={pressed}
      aria-haspopup="dialog"
      onClick={onClick}
      className={cn(
        "flex h-14 w-full min-w-0 flex-col items-center justify-center gap-1 px-1 transition-colors",
        active
          ? "text-foreground"
          : "text-muted-foreground active:text-foreground",
      )}
    >
      <Icon
        className={cn("size-5 shrink-0", active && "stroke-[2.25]")}
        aria-hidden
      />
      <span className="max-w-full truncate text-[9px] font-bold uppercase tracking-[0.06em]">
        {label}
      </span>
      <span
        className={cn(
          "h-0.5 w-5 rounded-none transition-colors",
          active ? "bg-primary" : "bg-transparent",
        )}
        aria-hidden
      />
    </button>
  );
}

function MobileMenuDrawer({
  entries,
  open,
  onOpenChange,
}: {
  entries: ShellNavEntry[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="max-h-[85dvh] gap-0 overflow-y-auto border-border bg-background p-0 shadow-none md:hidden"
      >
        <SheetHeader className="flex-row items-center justify-between space-y-0 border-b border-border px-4 py-3 text-left">
          <div>
            <SheetTitle className="font-sans text-[11px] font-bold uppercase tracking-[0.16em]">
              {copy.nav.menuTitle}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {copy.nav.primaryLabel}
            </SheetDescription>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="inline-flex size-9 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
            aria-label={copy.nav.closeMenu}
          >
            <X className="size-4" />
          </button>
        </SheetHeader>

        <div className="flex flex-col gap-5 px-3 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {entries.map((entry) =>
            entry.kind === "section" ? (
              <MenuSection
                key={entry.id}
                section={entry}
                onNavigate={() => onOpenChange(false)}
              />
            ) : (
              <MenuLeafLink
                key={entry.id}
                item={entry}
                onNavigate={() => onOpenChange(false)}
              />
            ),
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function MenuSection({
  section,
  onNavigate,
}: {
  section: ShellNavSection;
  onNavigate: () => void;
}) {
  const Icon = NAV_ICONS[section.id] ?? Wallet;

  return (
    <section aria-label={copy.nav.sectionNavLabel(section.label)}>
      <div className="mb-2 flex items-center gap-2 px-1">
        <Icon className="size-3.5 text-muted-foreground" aria-hidden />
        <h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          {section.label}
        </h2>
      </div>
      <ul className="border border-border">
        {section.items.map((item, index) => (
          <li key={item.id} className="border-b border-border last:border-b-0">
            <DrawerLink
              item={item}
              index={index}
              onNavigate={onNavigate}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function MenuLeafLink({
  item,
  onNavigate,
}: {
  item: ShellNavLink;
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const active = isNavHrefActive(pathname, item.href);
  const Icon = NAV_ICONS[item.id] ?? Settings;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-3 border border-border px-3 py-3.5 transition-colors",
        active
          ? "bg-primary text-primary-foreground"
          : "text-foreground hover:bg-muted",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="text-[12px] font-bold uppercase tracking-[0.12em]">
        {item.label}
      </span>
    </Link>
  );
}

function DrawerLink({
  item,
  index,
  onNavigate,
}: {
  item: ShellNavLink;
  index: number;
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const active = isNavHrefActive(pathname, item.href);
  const number = String(index + 1).padStart(2, "0");

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "flex items-baseline gap-3 px-3 py-3.5 text-[12px] font-bold uppercase tracking-[0.12em] transition-colors",
        active
          ? "bg-primary text-primary-foreground"
          : "text-foreground hover:bg-muted",
      )}
    >
      <span
        className={cn(
          "stat-value text-lg",
          active ? "text-primary-foreground" : "text-muted-foreground",
        )}
      >
        {number}
      </span>
      <span>{item.label}</span>
    </Link>
  );
}
