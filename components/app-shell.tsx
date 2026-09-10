"use client";

import {
  Car,
  House,
  Menu,
  Settings,
  Users,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const items = [
  { href: routes.home, label: copy.nav.home, icon: House },
  { href: routes.customers, label: copy.nav.customers, icon: Users },
  { href: routes.vehicles, label: copy.nav.vehicles, icon: Car },
  { href: routes.addWork, label: copy.nav.addWork, icon: Wrench },
  { href: routes.settings, label: copy.nav.settings, icon: Settings },
] as const;

export function AppShell({
  workshopName,
  children,
}: {
  workshopName: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-1">
      <aside className="hidden w-60 shrink-0 border-r border-sidebar-border bg-sidebar md:flex md:flex-col">
        <Brand workshopName={workshopName} />
        <NavList />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border bg-card/80 px-4 py-3 backdrop-blur md:hidden">
          <Brand workshopName={workshopName} compact />
          <MobileMenu workshopName={workshopName} />
        </header>
        <main className="flex-1 px-4 py-6 pb-24 md:px-8 md:pb-8">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur md:hidden">
          <ul className="grid grid-cols-5">
            {items.map((item) => (
              <li key={item.href}>
                <BottomLink {...item} />
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}

function Brand({
  workshopName,
  compact = false,
}: {
  workshopName: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn("px-4 py-4", !compact && "border-b border-sidebar-border")}>
      <p className="font-display text-xl text-primary">{copy.appName}</p>
      <p className="truncate text-sm text-muted-foreground">{workshopName}</p>
    </div>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1 p-3">
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground hover:bg-sidebar-accent/70",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function BottomLink({
  href,
  label,
  icon: Icon,
}: (typeof items)[number]) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      className={cn(
        "flex flex-col items-center gap-1 px-1 py-2 text-[11px] leading-tight",
        active ? "text-primary" : "text-muted-foreground",
      )}
    >
      <Icon className="size-5" />
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}

function MobileMenu({ workshopName }: { workshopName: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" aria-label={copy.nav.openMenu}>
          <Menu className="size-4" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="bg-sidebar p-0">
        <SheetHeader className="sr-only">
          <SheetTitle>{copy.appName}</SheetTitle>
        </SheetHeader>
        <Brand workshopName={workshopName} />
        <NavList onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
