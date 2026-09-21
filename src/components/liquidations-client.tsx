"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createLiquidationBatch } from "@/lib/actions/liquidations";
import { copy } from "@/lib/copy";
import type {
  LiquidatableUnitRow,
  PaymentMethodKind,
  WorkshopPaymentMethodRow,
} from "@/lib/economics-types";
import type { LiquidationBatchSummary } from "@/lib/liquidations";
import { centsToDollarString } from "@/lib/money";
import { routes } from "@/lib/routes";

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function LiquidationsClient({
  units,
  methods,
  batches,
}: {
  units: LiquidatableUnitRow[];
  methods: WorkshopPaymentMethodRow[];
  batches: LiquidationBatchSummary[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [customerId, setCustomerId] = useState<string>("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [methodId, setMethodId] = useState(methods[0]?.id ?? "");
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState(todayIso());
  const [notes, setNotes] = useState("");

  const customers = useMemo(() => {
    const map = new Map<string, string>();
    for (const unit of units) {
      map.set(unit.customerId, unit.customerName);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [units]);

  const visibleUnits = useMemo(() => {
    if (!customerId) {
      return units;
    }
    return units.filter((unit) => unit.customerId === customerId);
  }, [units, customerId]);

  const selectedUnits = useMemo(
    () => visibleUnits.filter((unit) => selected.has(unit.id)),
    [visibleUnits, selected],
  );

  const selectedTotal = selectedUnits.reduce(
    (sum, unit) => sum + unit.amountCents,
    0,
  );

  const selectedCustomerId =
    selectedUnits[0]?.customerId ?? (customerId || null);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function selectWholePart(partId: string) {
    const partUnits = visibleUnits.filter((unit) => unit.partId === partId);
    setSelected((prev) => {
      const next = new Set(prev);
      const allSelected = partUnits.every((unit) => next.has(unit.id));
      for (const unit of partUnits) {
        if (allSelected) {
          next.delete(unit.id);
        } else {
          next.add(unit.id);
        }
      }
      return next;
    });
  }

  function onCustomerChange(nextId: string) {
    setCustomerId(nextId);
    setSelected(new Set());
  }

  function submit() {
    if (!selectedCustomerId) {
      toast.error(copy.liquidations.errors.customer);
      return;
    }
    startTransition(async () => {
      const result = await createLiquidationBatch({
        customerId: selectedCustomerId,
        unitIds: [...selected],
        paymentMethodId: methodId,
        paymentReference: reference,
        paidAt,
        notes,
      });
      if (result && "error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success);
      setSelected(new Set());
      setReference("");
      setNotes("");
      router.refresh();
    });
  }

  if (units.length === 0) {
    return (
      <EmptyState
        title={copy.liquidations.empty}
        description={copy.liquidations.emptyHint}
        action={{ href: routes.works, label: copy.maintenance.title }}
      />
    );
  }

  return (
    <div className="grid gap-8">
      <div className="grid gap-3">
        <div className="grid gap-1.5 sm:max-w-sm">
          <Label htmlFor="liquidation-customer">
            {copy.liquidations.pickCustomer}
          </Label>
          <select
            id="liquidation-customer"
            className="h-10 border border-border bg-background px-3 text-sm"
            value={customerId}
            onChange={(event) => onCustomerChange(event.target.value)}
          >
            <option value="">{copy.liquidations.allCustomers}</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </div>

        <ul className="grid gap-2">
          {visibleUnits.map((unit) => {
            const isPartSubline = unit.partId != null;
            return (
              <li
                key={unit.id}
                className="flex flex-wrap items-start justify-between gap-3 border border-border px-3 py-3"
              >
                <label className="flex min-w-0 flex-1 items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 border border-border"
                    checked={selected.has(unit.id)}
                    onChange={() => toggle(unit.id)}
                  />
                  <span className="grid min-w-0 gap-0.5">
                    <span className="text-sm font-medium">{unit.label}</span>
                    <span className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                      {copy.liquidations.kind[unit.kind]} · {unit.jobTitle} ·{" "}
                      {unit.customerName}
                    </span>
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  {isPartSubline && unit.kind === "part_base" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => selectWholePart(unit.partId!)}
                    >
                      {copy.liquidations.selectPart}
                    </Button>
                  ) : null}
                  <span className="numeric text-sm font-bold">
                    {formatUsd(unit.amountCents)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="grid gap-4 border border-border p-4">
        <p className="text-sm font-bold uppercase tracking-[0.08em]">
          {copy.liquidations.selectedTotal}:{" "}
          <span className="numeric">{formatUsd(selectedTotal)}</span>
        </p>

        {methods.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {copy.liquidations.noMethods}{" "}
            <Link
              href={routes.settingsSection("pagos")}
              className="underline underline-offset-2"
            >
              {copy.settings.sections.pagos}
            </Link>
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="liquidation-method">
                  {copy.liquidations.method}
                </Label>
                <select
                  id="liquidation-method"
                  className="h-10 border border-border bg-background px-3 text-sm"
                  value={methodId}
                  onChange={(event) => setMethodId(event.target.value)}
                >
                  {methods.map((method) => (
                    <option key={method.id} value={method.id}>
                      {
                        copy.paymentMethods.kinds[
                          method.kind as PaymentMethodKind
                        ]
                      }
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="liquidation-paid-at">
                  {copy.liquidations.paidAt}
                </Label>
                <Input
                  id="liquidation-paid-at"
                  type="date"
                  value={paidAt}
                  onChange={(event) => setPaidAt(event.target.value)}
                />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="liquidation-reference">
                  {copy.liquidations.reference}
                </Label>
                <Input
                  id="liquidation-reference"
                  value={reference}
                  placeholder={copy.liquidations.referencePlaceholder}
                  onChange={(event) => setReference(event.target.value)}
                />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="liquidation-notes">
                  {copy.liquidations.notes}
                </Label>
                <Input
                  id="liquidation-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </div>
            </div>
            <Button
              type="button"
              disabled={pending || selected.size === 0 || !methodId}
              onClick={submit}
            >
              {pending ? copy.common.loading : copy.liquidations.submit}
            </Button>
          </>
        )}
      </div>

      {batches.length > 0 ? (
        <div className="grid gap-3">
          <h2 className="font-display text-lg uppercase tracking-[0.06em]">
            {copy.liquidations.recent}
          </h2>
          <ul className="grid gap-2">
            {batches.map((batch) => (
              <li
                key={batch.id}
                className="flex flex-wrap items-center justify-between gap-2 border border-border px-3 py-2 text-sm"
              >
                <span>
                  {batch.customerName} ·{" "}
                  {
                    copy.paymentMethods.kinds[
                      batch.paymentMethodKind as PaymentMethodKind
                    ]
                  }
                  {batch.paymentReference
                    ? ` · ${batch.paymentReference}`
                    : ""}
                </span>
                <span className="numeric font-bold">
                  {formatUsd(batch.totalCents)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
