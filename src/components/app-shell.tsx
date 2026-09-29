"use client";

import { ChevronUp, Plus } from "lucide-react";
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
  isNavHrefActive,
  isSectionActive,
  type ShellNavEntry,
  type ShellNavLink,
  type ShellNavSection,
} from "@/lib/shell-nav";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

export function ShellDesktopNav({ entries }: { entries: ShellNavEntry[] }) {
  const items = flattenShellNav(entries);

  return (
    <nav className="hidden md:block" aria-label={copy.nav.primaryLabel}>
      <ul className="flex items-center gap-1">
        {items.map((item) => (
          <li key={item.id}>
            <NavLinkBox
              href={item.href}
              label={item.label}
              className="px-3 py-1.5 tracking-[0.1em]"
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function ShellMobileNav({ entries }: { entries: ShellNavEntry[] }) {
  const pathname = usePathname();
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);

  useEffect(() => {
    setOpenSectionId(null);
  }, [pathname]);

  const openSection =
    entries.find(
      (entry): entry is ShellNavSection =>
        entry.kind === "section" && entry.id === openSectionId,
    ) ?? null;

  return (
    <>
      <nav
        className="shrink-0 border-t border-border bg-background p-2 print:hidden md:hidden"
        aria-label={copy.nav.primaryLabel}
      >
        <ul
          className={cn(
            "grid gap-1",
            entries.length >= 6 ? "grid-cols-6" : "grid-cols-5",
          )}
        >
          {entries.map((entry) => (
            <li key={entry.id}>
              {entry.kind === "link" ? (
                <NavLinkBox
                  href={entry.href}
                  label={entry.label}
                  className="w-full justify-center px-1.5 py-2 tracking-[0.08em]"
                />
              ) : (
                <SectionTrigger
                  section={entry}
                  open={openSectionId === entry.id}
                  onOpenChange={(open) =>
                    setOpenSectionId(open ? entry.id : null)
                  }
                />
              )}
            </li>
          ))}
        </ul>
      </nav>

      <SectionDrawer
        section={openSection}
        open={openSection !== null}
        onOpenChange={(open) => {
          if (!open) setOpenSectionId(null);
        }}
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

function NavLinkBox({
  href,
  label,
  className,
  onNavigate,
}: {
  href: string;
  label: string;
  className?: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = isNavHrefActive(pathname, href);

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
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

function SectionTrigger({
  section,
  open,
  onOpenChange,
}: {
  section: ShellNavSection;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();
  const active = isSectionActive(pathname, section) || open;

  return (
    <button
      type="button"
      aria-expanded={open}
      aria-haspopup="dialog"
      aria-label={
        open
          ? copy.nav.closeSection(section.label)
          : copy.nav.openSection(section.label)
      }
      onClick={() => onOpenChange(!open)}
      className={cn(
        "inline-flex w-full items-center justify-center gap-0.5 px-1.5 py-2 text-[10px] font-bold uppercase tracking-[0.08em] transition-colors",
        active
          ? "bg-foreground text-background"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <span>{section.label}</span>
      <ChevronUp
        className={cn(
          "size-3 shrink-0 transition-transform duration-200",
          open ? "rotate-0" : "rotate-180",
        )}
        aria-hidden
      />
    </button>
  );
}

function SectionDrawer({
  section,
  open,
  onOpenChange,
}: {
  section: ShellNavSection | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const label = section?.label ?? copy.nav.finances;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="gap-0 border-border bg-background p-0 shadow-none md:hidden"
      >
        <SheetHeader className="border-b border-border px-4 py-3">
          <SheetTitle className="font-sans text-[11px] font-bold uppercase tracking-[0.14em]">
            {label}
          </SheetTitle>
          <SheetDescription className="sr-only">
            {copy.nav.sectionNavLabel(label)}
          </SheetDescription>
        </SheetHeader>

        {section ? (
          <ul
            className="flex flex-col p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
            aria-label={copy.nav.sectionNavLabel(section.label)}
          >
            {section.items.map((item, index) => (
              <li key={item.id}>
                <SectionDrawerLink
                  item={item}
                  index={index}
                  onNavigate={() => onOpenChange(false)}
                />
              </li>
            ))}
          </ul>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function SectionDrawerLink({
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
        "flex items-baseline gap-3 border-b border-border px-3 py-3.5 text-[12px] font-bold uppercase tracking-[0.12em] transition-colors last:border-b-0",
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
