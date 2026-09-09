"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createMaintenanceRecord,
  updateMaintenanceRecord,
} from "@/lib/actions/maintenance";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import type { MaintenanceRecordRow } from "@/lib/maintenance";
import type { VehicleRecord } from "@/lib/vehicles";
import {
  formatDateDisplay,
  maintenanceFormSchema,
  recordStatusValues,
  type MaintenanceFormValues,
} from "@/lib/validations/maintenance";
import { cn } from "@/lib/utils";

const inputClass = "h-10 text-base";

function emptyValues(vehicleId?: string): MaintenanceFormValues {
  const today = new Date();
  const iso = format(today, "yyyy-MM-dd");
  return {
    vehicleId: vehicleId ?? "",
    title: "",
    description: "",
    date: iso,
    km: "",
    status: "draft",
    ownerNotes: "",
    internalNotes: "",
    nextServiceDate: "",
    nextServiceKm: "",
  };
}

function toFormValues(record: MaintenanceRecordRow): MaintenanceFormValues {
  return {
    vehicleId: record.vehicleId,
    title: record.title,
    description: record.description,
    date: record.date,
    km: String(record.km),
    status: record.status,
    ownerNotes: record.ownerNotes ?? "",
    internalNotes: record.internalNotes ?? "",
    nextServiceDate: record.nextServiceDate ?? "",
    nextServiceKm:
      record.nextServiceKm != null ? String(record.nextServiceKm) : "",
  };
}

function parseIsoToDate(iso: string | undefined): Date | undefined {
  if (!iso) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function DateField({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (iso: string) => void;
  error?: string;
}) {
  const selected = parseIsoToDate(value);

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            className={cn(
              inputClass,
              "justify-start font-normal",
              !selected && "text-muted-foreground",
            )}
          >
            <CalendarIcon className="mr-2 size-4" />
            {selected
              ? formatDateDisplay(format(selected, "yyyy-MM-dd"))
              : "DD/MM/AAAA"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            locale={es}
            selected={selected}
            onSelect={(day) => {
              if (day) {
                onChange(format(day, "yyyy-MM-dd"));
              }
            }}
          />
        </PopoverContent>
      </Popover>
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
    </div>
  );
}

export function MaintenanceForm({
  vehicles,
  record,
  defaultVehicleId,
  backHref,
}: {
  vehicles: VehicleRecord[];
  record?: MaintenanceRecordRow;
  defaultVehicleId?: string;
  backHref: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<MaintenanceFormValues>({
    resolver: zodResolver(maintenanceFormSchema),
    defaultValues: record
      ? toFormValues(record)
      : emptyValues(defaultVehicleId),
  });

  const title = record ? copy.maintenance.edit : copy.maintenance.add;
  const lockedVehicle = Boolean(record);

  return (
    <div className="mx-auto grid max-w-xl gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-medium">{title}</h1>
        <Button asChild variant="outline" className="h-10">
          <Link href={backHref}>{copy.common.cancel}</Link>
        </Button>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4"
            onSubmit={form.handleSubmit((values) => {
              startTransition(async () => {
                const result = record
                  ? await updateMaintenanceRecord(record.id, values)
                  : await createMaintenanceRecord(values);

                if (!result || "error" in result) {
                  toast.error(result?.error ?? copy.maintenance.errors.save);
                  return;
                }

                if (result.warning) {
                  toast.message(result.warning);
                } else {
                  toast.success(copy.maintenance.saved);
                }

                router.push(routes.work(result.id));
                router.refresh();
              });
            })}
          >
            <Field
              id="vehicleId"
              label={copy.maintenance.pickVehicle}
              error={form.formState.errors.vehicleId?.message}
            >
              <Controller
                control={form.control}
                name="vehicleId"
                render={({ field }) => (
                  <Select
                    value={field.value || undefined}
                    onValueChange={field.onChange}
                    disabled={lockedVehicle || vehicles.length === 0}
                  >
                    <SelectTrigger id="vehicleId" className={inputClass}>
                      <SelectValue
                        placeholder={copy.maintenance.pickVehiclePlaceholder}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {vehicles.map((vehicle) => (
                        <SelectItem key={vehicle.id} value={vehicle.id}>
                          {vehicle.nickname
                            ? `${vehicle.nickname} · ${vehicle.year} ${vehicle.make} ${vehicle.model}`
                            : `${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                          {vehicle.customerName
                            ? ` — ${vehicle.customerName}`
                            : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field
              id="title"
              label={copy.maintenance.jobTitle}
              error={form.formState.errors.title?.message}
            >
              <Input
                id="title"
                className={inputClass}
                {...form.register("title")}
              />
            </Field>

            <Controller
              control={form.control}
              name="date"
              render={({ field }) => (
                <DateField
                  id="date"
                  label={copy.maintenance.date}
                  value={typeof field.value === "string" ? field.value : ""}
                  onChange={field.onChange}
                  error={form.formState.errors.date?.message}
                />
              )}
            />

            <Field
              id="km"
              label={copy.maintenance.km}
              error={form.formState.errors.km?.message}
            >
              <Input
                id="km"
                inputMode="numeric"
                className={`${inputClass} numeric`}
                {...form.register("km")}
              />
            </Field>

            <Field
              id="description"
              label={copy.maintenance.description}
              error={form.formState.errors.description?.message}
            >
              <Textarea
                id="description"
                rows={4}
                {...form.register("description")}
              />
            </Field>

            <Field
              id="status"
              label={copy.maintenance.status}
              error={form.formState.errors.status?.message}
            >
              <Controller
                control={form.control}
                name="status"
                render={({ field }) => (
                  <Select
                    value={field.value ?? "draft"}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger id="status" className={inputClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {recordStatusValues.map((value) => (
                        <SelectItem key={value} value={value}>
                          {copy.maintenance.statusOptions[value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field
              id="internalNotes"
              label={copy.maintenance.internalNotes}
              error={form.formState.errors.internalNotes?.message}
            >
              <Textarea
                id="internalNotes"
                rows={3}
                {...form.register("internalNotes")}
              />
            </Field>

            <Field
              id="ownerNotes"
              label={copy.maintenance.ownerNotes}
              error={form.formState.errors.ownerNotes?.message}
            >
              <Textarea
                id="ownerNotes"
                rows={3}
                {...form.register("ownerNotes")}
              />
            </Field>

            <Controller
              control={form.control}
              name="nextServiceDate"
              render={({ field }) => (
                <DateField
                  id="nextServiceDate"
                  label={copy.maintenance.nextServiceDate}
                  value={typeof field.value === "string" ? field.value : ""}
                  onChange={field.onChange}
                  error={form.formState.errors.nextServiceDate?.message}
                />
              )}
            />

            <Field
              id="nextServiceKm"
              label={copy.maintenance.nextServiceKm}
              error={form.formState.errors.nextServiceKm?.message}
            >
              <Input
                id="nextServiceKm"
                inputMode="numeric"
                className={`${inputClass} numeric`}
                {...form.register("nextServiceKm")}
              />
            </Field>

            <Button type="submit" className="h-10" disabled={pending}>
              {pending ? copy.common.loading : copy.maintenance.save}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
    </div>
  );
}
