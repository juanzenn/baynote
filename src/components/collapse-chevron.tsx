import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

export function CollapseChevron({
  open,
  className,
}: {
  open: boolean;
  className?: string;
}) {
  return (
    <ChevronDown
      className={cn(
        "size-4 shrink-0 text-muted-foreground transition-transform",
        open ? "rotate-0" : "-rotate-90",
        className,
      )}
      aria-hidden
    />
  );
}
