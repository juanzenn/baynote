import { centsToDollarString } from "@/lib/money";
import { copy } from "@/lib/copy";
import type { RecordCostSummary } from "@/lib/calculations/summary";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function formatUsd(cents: number): string {
  return `$${centsToDollarString(cents)}`;
}

function CostRow({
  label,
  amountCents,
  emphasize = false,
}: {
  label: string;
  amountCents: number;
  emphasize?: boolean;
}) {
  return (
    <div
      className={
        emphasize
          ? "flex items-center justify-between gap-4 border-t border-border pt-3"
          : "flex items-center justify-between gap-4"
      }
    >
      <p className={emphasize ? "font-medium" : "text-muted-foreground"}>
        {label}
      </p>
      <p
        className={
          emphasize
            ? "numeric text-lg font-medium"
            : "numeric font-medium"
        }
      >
        {formatUsd(amountCents)}
      </p>
    </div>
  );
}

export function RecordCostSummaryCard({
  summary,
}: {
  summary: RecordCostSummary;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.cost.section}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <CostRow label={copy.cost.partsBase} amountCents={summary.partsBase} />
        <CostRow
          label={copy.cost.partsMarkup}
          amountCents={summary.partsMarkup}
        />
        <CostRow
          label={copy.cost.partsDelivery}
          amountCents={summary.partsDelivery}
        />
        <CostRow label={copy.cost.labor} amountCents={summary.laborSubtotal} />
        <CostRow
          label={copy.cost.total}
          amountCents={summary.total}
          emphasize
        />
      </CardContent>
    </Card>
  );
}
