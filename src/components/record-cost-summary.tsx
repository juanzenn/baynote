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
        <div className="flex items-center justify-between gap-4">
          <p className="text-muted-foreground">{copy.cost.parts}</p>
          <p className="numeric font-medium">{formatUsd(summary.partsSubtotal)}</p>
        </div>
        <div className="flex items-center justify-between gap-4">
          <p className="text-muted-foreground">{copy.cost.labor}</p>
          <p className="numeric font-medium">{formatUsd(summary.laborSubtotal)}</p>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
          <p className="font-medium">{copy.cost.total}</p>
          <p className="numeric text-lg font-medium">
            {formatUsd(summary.total)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
