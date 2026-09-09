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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createPart, deletePart, updatePart } from "@/lib/actions/parts";
import { partLineCents } from "@/lib/calculations/parts";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import type { PartRow } from "@/lib/parts";
import {
  partFormSchema,
  unitCostCentsToDollars,
  type PartFormValues,
} from "@/lib/validations/parts";

const inputClass = "h-10 text-base";

function formatUsd(cents: number): string {
  return `$${centsToDollarString(cents)}`;
}

function emptyValues(): PartFormValues {
  return {
    name: "",
    partNumber: "",
    brand: "",
    quantity: "1",
    unitCostDollars: "0.00",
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
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function PartForm({
  recordId,
  part,
  onDone,
}: {
  recordId: string;
  part?: PartRow;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<PartFormValues>({
    resolver: zodResolver(partFormSchema),
    defaultValues: part ? toFormValues(part) : emptyValues(),
  });

  return (
    <form
      className="grid gap-3 rounded-lg border border-border p-4"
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
          onDone();
          router.refresh();
        });
      })}
    >
      <p className="text-sm font-medium">
        {part ? copy.parts.edit : copy.parts.add}
      </p>
      <Field
        id="part-name"
        label={copy.parts.name}
        error={form.formState.errors.name?.message}
      >
        <Input
          id="part-name"
          className={inputClass}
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
              {...form.register("unitCostDollars")}
            />
          </div>
        </Field>
      </div>
      <Field
        id="part-notes"
        label={copy.parts.notes}
        error={form.formState.errors.notes?.message}
      >
        <Textarea id="part-notes" rows={2} {...form.register("notes")} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-10" disabled={pending}>
          {copy.parts.save}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-10"
          disabled={pending}
          onClick={onDone}
        >
          {copy.common.cancel}
        </Button>
      </div>
    </form>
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
  markupBps,
}: {
  recordId: string;
  parts: PartRow[];
  markupBps: number;
}) {
  const [mode, setMode] = useState<"list" | "add" | string>("list");

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>{copy.parts.section}</CardTitle>
        {mode === "list" ? (
          <Button
            type="button"
            variant="outline"
            className="h-9"
            onClick={() => setMode("add")}
          >
            {copy.parts.add}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-4">
        {mode === "add" ? (
          <PartForm
            recordId={recordId}
            onDone={() => setMode("list")}
          />
        ) : null}

        {parts.length === 0 && mode === "list" ? (
          <p className="text-sm text-muted-foreground">{copy.parts.empty}</p>
        ) : null}

        <ul className="grid gap-3">
          {parts.map((part) => {
            const line = partLineCents(
              part.quantity,
              part.unitCostCents,
              markupBps,
            );
            if (mode === part.id) {
              return (
                <li key={part.id}>
                  <PartForm
                    recordId={recordId}
                    part={part}
                    onDone={() => setMode("list")}
                  />
                </li>
              );
            }
            return (
              <li
                key={part.id}
                className="grid gap-2 rounded-lg border border-border p-3 text-sm"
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
                {mode === "list" ? (
                  <div className="flex flex-wrap gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9"
                      onClick={() => setMode(part.id)}
                    >
                      {copy.common.edit}
                    </Button>
                    <RemovePartButton partId={part.id} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
