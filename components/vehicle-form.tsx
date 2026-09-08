"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useTransition, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createVehicle, updateVehicle } from "@/lib/actions/vehicles";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import type { VehicleRecord } from "@/lib/vehicles";
import {
  fuelTypeValues,
  transmissionValues,
  vehicleFormSchema,
  type VehicleFormValues,
} from "@/lib/validations/vehicles";

const inputClass = "h-10 text-base";

function emptyValues(): VehicleFormValues {
  return {
    make: "",
    model: "",
    year: "",
    currentKm: "",
    registration: "",
    vin: "",
    color: "",
    fuelType: null,
    transmission: null,
    nickname: "",
    notes: "",
  };
}

function toFormValues(vehicle: VehicleRecord): VehicleFormValues {
  return {
    make: vehicle.make,
    model: vehicle.model,
    year: String(vehicle.year),
    currentKm: String(vehicle.currentKm),
    registration: vehicle.registration ?? "",
    vin: vehicle.vin ?? "",
    color: vehicle.color ?? "",
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    nickname: vehicle.nickname ?? "",
    notes: vehicle.notes ?? "",
  };
}

export function VehicleForm({
  customerId,
  vehicle,
  backHref,
}: {
  customerId: string;
  vehicle?: VehicleRecord;
  backHref: string;
}) {
  const [pending, startTransition] = useTransition();
  const form = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleFormSchema),
    defaultValues: vehicle ? toFormValues(vehicle) : emptyValues(),
  });

  const title = vehicle ? copy.vehicles.edit : copy.vehicles.add;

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
                const result = vehicle
                  ? await updateVehicle(vehicle.id, values)
                  : await createVehicle(customerId, values);
                if (result?.error) {
                  toast.error(result.error);
                }
              });
            })}
          >
            <Field
              id="make"
              label={copy.vehicles.make}
              error={form.formState.errors.make?.message}
            >
              <Input id="make" className={inputClass} {...form.register("make")} />
            </Field>
            <Field
              id="model"
              label={copy.vehicles.model}
              error={form.formState.errors.model?.message}
            >
              <Input id="model" className={inputClass} {...form.register("model")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="year"
                label={copy.vehicles.year}
                error={form.formState.errors.year?.message}
              >
                <Input
                  id="year"
                  inputMode="numeric"
                  className={`${inputClass} numeric`}
                  {...form.register("year")}
                />
              </Field>
              <Field
                id="currentKm"
                label={copy.vehicles.currentKm}
                error={form.formState.errors.currentKm?.message}
              >
                <Input
                  id="currentKm"
                  inputMode="numeric"
                  className={`${inputClass} numeric`}
                  {...form.register("currentKm")}
                />
              </Field>
            </div>
            <Field
              id="nickname"
              label={copy.vehicles.nickname}
              error={form.formState.errors.nickname?.message}
            >
              <Input
                id="nickname"
                className={inputClass}
                {...form.register("nickname")}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="registration"
                label={copy.vehicles.registration}
                error={form.formState.errors.registration?.message}
              >
                <Input
                  id="registration"
                  className={`${inputClass} numeric`}
                  {...form.register("registration")}
                />
              </Field>
              <Field
                id="vin"
                label={copy.vehicles.vin}
                error={form.formState.errors.vin?.message}
              >
                <Input
                  id="vin"
                  className={`${inputClass} numeric`}
                  {...form.register("vin")}
                />
              </Field>
            </div>
            <Field
              id="color"
              label={copy.vehicles.color}
              error={form.formState.errors.color?.message}
            >
              <Input id="color" className={inputClass} {...form.register("color")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="fuelType"
                label={copy.vehicles.fuelType}
                error={form.formState.errors.fuelType?.message}
              >
                <Controller
                  control={form.control}
                  name="fuelType"
                  render={({ field }) => (
                    <Select
                      value={(field.value as string | null) ?? "none"}
                      onValueChange={(value) =>
                        field.onChange(value === "none" ? null : value)
                      }
                    >
                      <SelectTrigger id="fuelType" className={inputClass}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          {copy.vehicles.noneOption}
                        </SelectItem>
                        {fuelTypeValues.map((value) => (
                          <SelectItem key={value} value={value}>
                            {copy.vehicles.fuelOptions[value]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field
                id="transmission"
                label={copy.vehicles.transmission}
                error={form.formState.errors.transmission?.message}
              >
                <Controller
                  control={form.control}
                  name="transmission"
                  render={({ field }) => (
                    <Select
                      value={(field.value as string | null) ?? "none"}
                      onValueChange={(value) =>
                        field.onChange(value === "none" ? null : value)
                      }
                    >
                      <SelectTrigger id="transmission" className={inputClass}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          {copy.vehicles.noneOption}
                        </SelectItem>
                        {transmissionValues.map((value) => (
                          <SelectItem key={value} value={value}>
                            {copy.vehicles.transmissionOptions[value]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            </div>
            <Field
              id="notes"
              label={copy.vehicles.notes}
              error={form.formState.errors.notes?.message}
            >
              <Textarea id="notes" rows={4} {...form.register("notes")} />
            </Field>
            <Button type="submit" className="h-10" disabled={pending}>
              {pending ? copy.common.loading : copy.vehicles.save}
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
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
