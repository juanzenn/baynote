import { cn } from "@/lib/utils";

export type StatItem = {
  label: string;
  value: string | number;
  hint?: string;
};

/**
 * Hairline-divided row of oversized numerals. The 1px gaps come from the
 * container background showing through, which keeps the rules even no matter
 * how the cells wrap.
 */
export function StatStrip({
  items,
  className,
}: {
  items: StatItem[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "tick-frame grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4",
        className,
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="grid gap-2 bg-background px-4 py-4">
          <p className="stat-value text-4xl md:text-5xl">{item.value}</p>
          <div className="grid gap-0.5">
            <p className="section-label">{item.label}</p>
            {item.hint ? (
              <p className="numeric text-[11px] text-muted-foreground">
                {item.hint}
              </p>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
