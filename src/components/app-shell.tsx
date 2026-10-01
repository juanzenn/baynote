"use client";

import {
  Banknote,
  Car,
  ChartPie,
  ChevronDown,
  ClipboardList,
  HandCoins,
  Home,
  Landmark,
  Menu,
  PiggyBank,
  Plus,
  Settings,
  Truck,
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { copy } from "@/lib/copy";
import {
  isMobileMenuActive,
  isNavHrefActive,
  isSectionActive,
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
  liquidations: Banknote,
  caja: PiggyBank,
  cuentas: Landmark,
  providers: Truck,
  utilidad: HandCoins,
  resumen: ChartPie,
  "my-nomina": HandCoins,
};

/**
 * Desktop top bar: leaf links stay flat; Finanzas (and future sections)
 * open as a mega menu so the bar does not grow with every economics module.
 */
export function ShellDesktopNav({ entries }: { entries: ShellNavEntry[] }) {
  return (
    <nav className="hidden md:block" aria-label={copy.nav.primaryLabel}>
      <ul className="flex items-center gap-1">
        {entries.map((entry) =>
          entry.kind === "section" ? (
            <li key={entry.id}>
              <DesktopSectionMegaMenu section={entry} />
            </li>
          ) : (
            <li key={entry.id}>
              <DesktopNavLink item={entry} />
            </li>
          ),
        )}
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

const desktopNavTriggerClass =
  "inline-flex items-center gap-1 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] transition-colors";

function DesktopNavLink({ item }: { item: ShellNavLink }) {
  const pathname = usePathname();
  const active = isNavHrefActive(pathname, item.href);

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        desktopNavTriggerClass,
        active
          ? "bg-foreground text-background"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {item.label}
    </Link>
  );
}

function DesktopSectionMegaMenu({ section }: { section: ShellNavSection }) {
  const pathname = usePathname();
  const active = isSectionActive(pathname, section);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={
            open
              ? copy.nav.closeSection(section.label)
              : copy.nav.openSection(section.label)
          }
          className={cn(
            desktopNavTriggerClass,
            active || open
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {section.label}
          <ChevronDown
            className={cn(
              "size-3.5 transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-[min(22rem,calc(100vw-2rem))] rounded-none border border-border bg-background p-0 shadow-none"
      >
        <div className="border-b border-border px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            {section.label}
          </p>
        </div>
        <ul className="grid grid-cols-2">
          {section.items.map((item) => {
            const itemActive = isNavHrefActive(pathname, item.href);
            const Icon = NAV_ICONS[item.id] ?? Wallet;
            return (
              <li
                key={item.id}
                className="border-b border-r border-border odd:[&:last-child]:border-r-0 even:border-r-0"
              >
                <Link
                  href={item.href}
                  aria-current={itemActive ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex h-full min-h-16 flex-col items-start justify-center gap-2 px-3 py-3 transition-colors",
                    itemActive
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground hover:bg-muted",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="text-[11px] font-bold uppercase tracking-[0.1em]">
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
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
        {section.items.map((item) => (
          <li key={item.id} className="border-b border-border last:border-b-0">
            <MenuLeafLink item={item} onNavigate={onNavigate} bordered={false} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function MenuLeafLink({
  item,
  onNavigate,
  bordered = true,
}: {
  item: ShellNavLink;
  onNavigate: () => void;
  bordered?: boolean;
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
        "flex items-center gap-3 px-3 py-3.5 transition-colors",
        bordered && "border border-border",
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
