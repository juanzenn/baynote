"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { InlineError } from "@/components/ui/inline-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { createPart, deletePart, updatePart } from "@/lib/actions/parts";
import { partLineCents } from "@/lib/calculations/parts";
import { copy } from "@/lib/copy";
import { bpsToPercentString, centsToDollarString } from "@/lib/money";
import type { PartRow } from "@/lib/parts";
import {
  deliveryCostCentsToDollars,
  markupBpsToPercent,
  partFormSchema,
  unitCostCentsToDollars,
  type PartFormValues,
} from "@/lib/validations/parts";

const inputClass = "h-10 text-base";

function formatUsd(cents: number): string {
  return `$${centsToDollarString(cents)}`;
}

function emptyValues(defaultMarkupBps: number): PartFormValues {
  return {
    name: "",
    partNumber: "",
    brand: "",
    quantity: "1",
    unitCostDollars: "0.00",
    markupPercent: markupBpsToPercent(defaultMarkupBps),
    deliveryCostDollars: "0.00",
    notes: "",
  };
}

function toFormValues(part: PartRow): PartFormValues {
  return {
    name: part.name,
    partNumber: part.partNumber ?? "",
    brand: part.brand ?? "",
    quantity: part.quantity,
    unitCostDollars: unitCostCentsToDollars(part.unitCostCents),
    markupPercent: markupBpsToPercent(part.markupBps),
    deliveryCostDollars: deliveryCostCentsToDollars(part.deliveryCostCents),
    notes: part.notes ?? "",
  };
}

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
      <InlineError>{error}</InlineError>
    </div>
  );
}

function PartFormFields({
  form,
  pending,
}: {
  form: ReturnType<typeof useForm<PartFormValues>>;
  pending: boolean;
}) {
  return (
    <div className="grid gap-3 px-4">
      <Field
        id="part-name"
        label={copy.parts.name}
        error={form.formState.errors.name?.message}
      >
        <Input
          id="part-name"
          className={inputClass}
          disabled={pending}
          {...form.register("name")}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="part-number"
          label={copy.parts.partNumber}
          error={form.formState.errors.partNumber?.message}
        >
          <Input
            id="part-number"
            className={inputClass}
            disabled={pending}
            {...form.register("partNumber")}
          />
        </Field>
        <Field
          id="part-brand"
          label={copy.parts.brand}
          error={form.formState.errors.brand?.message}
        >
          <Input
            id="part-brand"
            className={inputClass}
            disabled={pending}
            {...form.register("brand")}
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="part-qty"
          label={copy.parts.quantity}
          error={form.formState.errors.quantity?.message}
        >
          <Input
            id="part-qty"
            className={`${inputClass} numeric`}
            inputMode="decimal"
            disabled={pending}
            {...form.register("quantity")}
          />
        </Field>
        <Field
          id="part-cost"
          label={copy.parts.unitCost}
          hint={copy.parts.unitCostHint}
          error={form.formState.errors.unitCostDollars?.message}
        >
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">
              $
            </span>
            <Input
              id="part-cost"
              className={`${inputClass} numeric pl-7`}
              inputMode="decimal"
              disabled={pending}
              {...form.register("unitCostDollars")}
            />
          </div>
        </Field>
      </div>
      <div className="grid gap-3 border border-border p-3 sm:grid-cols-2">
        <Field
          id="part-markup"
          label={copy.parts.markup}
          hint={copy.parts.markupHint}
          error={form.formState.errors.markupPercent?.message}
        >
          <div className="relative">
            <Input
              id="part-markup"
              className={`${inputClass} numeric pr-8`}
              inputMode="decimal"
              disabled={pending}
              {...form.register("markupPercent")}
            />
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
              %
            </span>
          </div>
        </Field>
        <Field
          id="part-delivery"
          label={copy.parts.delivery}
          hint={copy.parts.deliveryHint}
          error={form.formState.errors.deliveryCostDollars?.message}
        >
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">
              $
            </span>
            <Input
              id="part-delivery"
              className={`${inputClass} numeric pl-7`}
              inputMode="decimal"
              disabled={pending}
              {...form.register("deliveryCostDollars")}
            />
          </div>
        </Field>
      </div>
      <Field
        id="part-notes"
        label={copy.parts.notes}
        error={form.formState.errors.notes?.message}
      >
        <Textarea
          id="part-notes"
          rows={2}
          disabled={pending}
          {...form.register("notes")}
        />
      </Field>
    </div>
  );
}

function PartSheet({
  open,
  onOpenChange,
  recordId,
  part,
  defaultMarkupBps,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recordId: string;
  part?: PartRow;
  defaultMarkupBps: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<PartFormValues>({
    resolver: zodResolver(partFormSchema),
    values: part ? toFormValues(part) : emptyValues(defaultMarkupBps),
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-md"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById("part-name")?.focus();
        }}
      >
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={form.handleSubmit((values) => {
            startTransition(async () => {
              const result = part
                ? await updatePart(part.id, values)
                : await createPart(recordId, values);
              if (result.error) {
                toast.error(result.error);
                return;
              }
              toast.success(result.success);
              onOpenChange(false);
              router.refresh();
            });
          })}
        >
          <SheetHeader className="border-b border-border">
            <SheetTitle>{part ? copy.parts.edit : copy.parts.add}</SheetTitle>
            <SheetDescription>{copy.parts.economics}</SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto py-4">
            <PartFormFields form={form} pending={pending} />
          </div>
          <SheetFooter className="border-t border-border sm:flex-row">
            <Button type="submit" className="h-10" disabled={pending}>
              {copy.parts.save}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              {copy.common.cancel}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function RemovePartButton({ partId }: { partId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="h-9 text-destructive"
          disabled={pending}
        >
          {copy.parts.remove}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.parts.removeConfirmTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            {copy.parts.removeConfirmBody}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{copy.common.cancel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              startTransition(async () => {
                const result = await deletePart(partId);
                if (result.error) {
                  toast.error(result.error);
                  return;
                }
                toast.success(result.success);
                router.refresh();
              });
            }}
          >
            {copy.parts.removeConfirmAction}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function RecordPartsSection({
  recordId,
  parts,
  defaultMarkupBps,
}: {
  recordId: string;
  parts: PartRow[];
  defaultMarkupBps: number;
}) {
  const [sheet, setSheet] = useState<"closed" | "add" | string>("closed");

  const openPart =
    sheet !== "closed" && sheet !== "add"
      ? parts.find((part) => part.id === sheet)
      : undefined;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>{copy.parts.section}</CardTitle>
        <Button
          type="button"
          variant="outline"
          className="h-9"
          onClick={() => setSheet("add")}
        >
          {copy.parts.add}
        </Button>
      </CardHeader>
      <CardContent className="grid gap-4">
        {parts.length === 0 ? (
          <p className="text-sm text-muted-foreground">{copy.parts.empty}</p>
        ) : null}

        <ul className="grid gap-3">
          {parts.map((part) => {
            const line = partLineCents(
              part.quantity,
              part.unitCostCents,
              part.markupBps,
              part.deliveryCostCents,
            );
            return (
              <li
                key={part.id}
                className="grid gap-2 border border-border p-3 text-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="grid gap-1">
                    <p className="font-medium">{part.name}</p>
                    <p className="text-muted-foreground">
                      {[part.brand, part.partNumber].filter(Boolean).join(" · ") ||
                        null}
                    </p>
                  </div>
                  <p className="numeric font-medium">{formatUsd(line)}</p>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                  <span>
                    {copy.parts.quantity}:{" "}
                    <span className="numeric text-foreground">
                      {part.quantity}
                    </span>
                  </span>
                  <span>
                    {copy.parts.unitCost}:{" "}
                    <span className="numeric text-foreground">
                      {formatUsd(part.unitCostCents)}
                    </span>
                  </span>
                  <span>
                    {copy.parts.markup}:{" "}
                    <span className="numeric text-foreground">
                      {bpsToPercentString(part.markupBps)}%
                    </span>
                  </span>
                  <span>
                    {copy.parts.delivery}:{" "}
                    <span className="numeric text-foreground">
                      {formatUsd(part.deliveryCostCents)}
                    </span>
                  </span>
                  <span>
                    {copy.parts.lineTotal}:{" "}
                    <span className="numeric text-foreground">
                      {formatUsd(line)}
                    </span>
                  </span>
                </div>
                {part.notes ? (
                  <p className="whitespace-pre-wrap text-muted-foreground">
                    {part.notes}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9"
                    onClick={() => setSheet(part.id)}
                  >
                    {copy.common.edit}
                  </Button>
                  <RemovePartButton partId={part.id} />
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>

      <PartSheet
        open={sheet !== "closed"}
        onOpenChange={(open) => {
          if (!open) setSheet("closed");
        }}
        recordId={recordId}
        part={openPart}
        defaultMarkupBps={defaultMarkupBps}
      />
    </Card>
  );
}
