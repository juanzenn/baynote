import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * Base pulse block for loading placeholders.
 * Uses muted field surfaces and the theme radius (0) — no shimmer gradient.
 */
function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse bg-muted", className)}
      {...props}
    />
  );
}

export { Skeleton };
