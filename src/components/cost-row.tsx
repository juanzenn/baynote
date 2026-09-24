import { centsToDollarString } from "@/lib/money";

export function formatCostUsd(cents: number): string {
  return `$${centsToDollarString(cents)}`;
}

export function CostRow({
  label,
  amountCents,
  emphasize = false,
  nested = false,
}: {
  label: string;
  amountCents: number;
  emphasize?: boolean;
  nested?: boolean;
}) {
  return (
    <div
      className={
        emphasize
          ? "flex items-center justify-between gap-4 border-t border-border pt-3"
          : "flex items-center justify-between gap-4"
      }
    >
      <p
        className={
          emphasize
            ? "font-medium"
            : nested
              ? "pl-3 text-muted-foreground"
              : "text-muted-foreground"
        }
      >
        {label}
      </p>
      <p
        className={
          emphasize
            ? "numeric text-lg font-medium"
            : "numeric font-medium"
        }
      >
        {formatCostUsd(amountCents)}
      </p>
    </div>
  );
}
