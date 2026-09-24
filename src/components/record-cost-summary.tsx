import { CostRow } from "@/components/cost-row";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { RecordCostSummary } from "@/lib/calculations/summary";
import { copy } from "@/lib/copy";

export type LaborTakeaway = {
  label: string;
  amountCents: number;
};

/** Owner job cost card: full parts breakdown, labor, optional takeaway, total. */
export function RecordCostSummaryCard({
  summary,
  laborTakeaway,
}: {
  summary: RecordCostSummary;
  /** Owner excess under the labor row. */
  laborTakeaway?: LaborTakeaway;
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
        {laborTakeaway ? (
          <CostRow
            label={laborTakeaway.label}
            amountCents={laborTakeaway.amountCents}
            nested
          />
        ) : null}
        <CostRow
          label={copy.cost.total}
          amountCents={summary.total}
          emphasize
        />
      </CardContent>
    </Card>
  );
}
