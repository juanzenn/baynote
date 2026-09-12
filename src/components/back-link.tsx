import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

export function BackLink({
  href,
  label,
  className,
}: {
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex w-fit items-center gap-1.5 border border-border bg-card px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors hover:bg-muted",
        className,
      )}
    >
      <ArrowLeft className="size-3.5" />
      {label}
    </Link>
  );
}
