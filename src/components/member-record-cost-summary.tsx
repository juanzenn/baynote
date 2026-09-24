import { CostRow } from "@/components/cost-row";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { copy } from "@/lib/copy";

/** Member job cost card: parts subtotal + personal commission only (no job total). */
export function MemberRecordCostSummaryCard({
  partsSubtotalCents,
  commissionCents,
}: {
  partsSubtotalCents: number;
  commissionCents: number;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.cost.section}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <CostRow label={copy.cost.parts} amountCents={partsSubtotalCents} />
        <CostRow
          label={copy.cost.myCommission}
          amountCents={commissionCents}
        />
      </CardContent>
    </Card>
  );
}
