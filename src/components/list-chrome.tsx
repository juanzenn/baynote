import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function FilterChip({
  href,
  label,
  count,
  active = false,
}: {
  href: string;
  label: string;
  count?: number;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {label}
      {count != null ? <span className="numeric">{count}</span> : null}
    </Link>
  );
}

export function ListToolbar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-y border-border py-2">
      {children}
    </div>
  );
}

export function ListFooter({ children }: { children: ReactNode }) {
  return (
    <p className="section-label border-t border-border pt-2">{children}</p>
  );
}
