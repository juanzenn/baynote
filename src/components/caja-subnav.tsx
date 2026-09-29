"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const items = [
  { href: routes.caja, label: copy.cajaNav.movements, exact: true },
  { href: routes.cajaNomina, label: copy.cajaNav.nomina, exact: false },
  { href: routes.cajaAssign, label: copy.cajaNav.assign, exact: false },
] as const;

export function CajaSubnav() {
  const pathname = usePathname();

  return (
    <nav aria-label={copy.cajaNav.label} className="border border-border">
      <ul className="flex gap-0 overflow-x-auto">
        {items.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="min-w-0 shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block border-r border-border px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors last:border-r-0",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-muted",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
