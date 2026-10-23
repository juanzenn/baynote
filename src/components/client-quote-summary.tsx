import { centsToDollarString } from "@/lib/money";
import type { ClientQuote } from "@/lib/calculations/client-quote";
import { copy } from "@/lib/copy";

function formatUsd(cents: number): string {
  return `$${centsToDollarString(cents)}`;
}

/**
 * Customer-facing cost breakdown: item costs already include workshop markup
 * and delivery. No separate “Recargo” or “Entrega” row.
 * Labor shows amount only (no duration). Parts show brand and notes when set.
 */
export function ClientQuoteSummary({
  quote,
  className,
}: {
  quote: ClientQuote;
  className?: string;
}) {
  return (
    <div className={className}>
      <section className="grid gap-3">
        <h2 className="font-display text-xl tracking-[0.04em]">
          {copy.clientQuote.parts}
        </h2>
        {quote.parts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {copy.clientQuote.partsEmpty}
          </p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {quote.parts.map((part, index) => (
              <li
                key={`${part.name}-${index}`}
                className="grid gap-1 py-3 text-sm"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="grid gap-0.5">
                    <p className="font-medium">{part.name}</p>
                    {part.brand ? (
                      <p className="text-muted-foreground">{part.brand}</p>
                    ) : null}
                  </div>
                  <p className="numeric font-medium">
                    {formatUsd(part.lineTotalCents)}
                  </p>
                </div>
                <p className="text-muted-foreground">
                  {copy.clientQuote.quantity}:{" "}
                  <span className="numeric">{part.quantity}</span>
                  {" · "}
                  {copy.clientQuote.itemCost}:{" "}
                  <span className="numeric">{formatUsd(part.itemCostCents)}</span>
                </p>
                {part.notes ? (
                  <p className="whitespace-pre-wrap text-muted-foreground">
                    {part.notes}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 grid gap-3">
        <h2 className="font-display text-xl tracking-[0.04em]">
          {copy.clientQuote.labor}
        </h2>
        {quote.labor.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {copy.clientQuote.laborEmpty}
          </p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {quote.labor.map((entry, index) => (
              <li
                key={`${entry.description}-${index}`}
                className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm"
              >
                <p className="font-medium">{entry.description}</p>
                <p className="numeric font-medium">
                  {formatUsd(entry.lineTotalCents)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 grid gap-2 border border-border bg-card px-4 py-4 text-sm">
        <div className="flex items-center justify-between gap-4">
          <p className="text-muted-foreground">{copy.clientQuote.partsSubtotal}</p>
          <p className="numeric font-medium">
            {formatUsd(quote.partsSubtotalCents)}
          </p>
        </div>
        <div className="flex items-center justify-between gap-4">
          <p className="text-muted-foreground">{copy.clientQuote.laborSubtotal}</p>
          <p className="numeric font-medium">
            {formatUsd(quote.laborSubtotalCents)}
          </p>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
          <p className="font-medium">{copy.clientQuote.total}</p>
          <p className="numeric text-lg font-medium">
            {formatUsd(quote.totalCents)}
          </p>
        </div>
      </section>
    </div>
  );
}
