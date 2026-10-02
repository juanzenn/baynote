import { copy } from "@/lib/copy";
import type {
  PaymentDestinationRow,
  PaymentMethodKind,
} from "@/lib/economics-types";

export function destinationLabel(
  kind: PaymentMethodKind,
  row?: Pick<PaymentDestinationRow, "banco" | "telefono" | "email"> | null,
): string {
  const kindLabel = copy.paymentMethods.kinds[kind];
  if (row?.banco) return `${kindLabel} · ${row.banco}`;
  if (row?.telefono) return `${kindLabel} · ${row.telefono}`;
  if (row?.email) return `${kindLabel} · ${row.email}`;
  return kindLabel;
}
