import { redirect } from "next/navigation";

import { EmptyState } from "@/components/empty-state";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import { getMyNomina } from "@/lib/owe-lines";
import { routes } from "@/lib/routes";
import { requireWorkshop } from "@/lib/workshop";

export const instant = false;

export const metadata = { title: copy.nomina.myTitle };

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es-VE", {
    dateStyle: "medium",
  }).format(new Date(iso));
}

export default async function MyNominaPage() {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    redirect(routes.signIn);
  }

  // Owners use Caja → Nómina; keep this surface for members.
  if (auth.role === "owner") {
    redirect(routes.cajaNomina);
  }

  const view = await getMyNomina();

  return (
    <div className="page-frame">
      <div className="grid gap-1">
        <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
          {copy.nomina.myTitle}
        </h1>
        <p className="max-w-xl text-sm text-muted-foreground">
          {copy.nomina.myHelper}
        </p>
      </div>

      <div className="tick-frame border border-border bg-border">
        <div className="grid gap-2 bg-background px-4 py-5">
          <p className="stat-value text-4xl md:text-5xl">
            {formatUsd(view.unpaidTotalCents)}
          </p>
          <p className="section-label">{copy.nomina.myUnpaid}</p>
        </div>
      </div>

      <section className="grid gap-3">
        <h2 className="section-label">{copy.nomina.myUnpaid}</h2>
        {view.unpaid.length === 0 ? (
          <EmptyState
            title={copy.nomina.myEmpty}
            description={copy.nomina.myEmptyHint}
          />
        ) : (
          <ul className="grid gap-2">
            {view.unpaid.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3"
              >
                <div className="grid min-w-0 gap-1">
                  <p className="font-medium">{row.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {copy.oweLines.kinds[row.kind]}
                    {row.customerName ? ` · ${row.customerName}` : ""}
                  </p>
                </div>
                <p className="numeric text-sm font-medium">
                  {formatUsd(row.amountCents)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {view.paid.length > 0 ? (
        <section className="grid gap-3">
          <h2 className="section-label">{copy.nomina.myPaid}</h2>
          <ul className="grid gap-2">
            {view.paid.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3"
              >
                <div className="grid min-w-0 gap-1">
                  <p className="font-medium">{row.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.paidAt ? formatDate(row.paidAt) : null}
                    {row.customerName ? ` · ${row.customerName}` : ""}
                  </p>
                </div>
                <p className="numeric text-sm font-medium text-muted-foreground">
                  {formatUsd(row.amountCents)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
