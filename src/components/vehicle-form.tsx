"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { ImagePicker } from "@/components/image-picker";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createVehicle,
  updateVehicle,
  upsertVehicleCover,
} from "@/lib/actions/vehicles";
import { copy } from "@/lib/copy";
import type { ProcessedWorkshopImage } from "@/lib/images/process";
import { catchActionError } from "@/lib/images/safe-upload";
import { routes } from "@/lib/routes";
import type { VehicleRecord } from "@/lib/vehicles";
import {
  fuelTypeValues,
  transmissionValues,
  vehicleFormSchema,
  type VehicleFormValues,
} from "@/lib/validations/vehicles";

const inputClass = "h-10 text-base";

export type VehicleFormCustomerOption = {
  id: string;
  name: string;
};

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
  customerId: initialCustomerId,
  customers,
  vehicle,
  backHref,
  existingCoverUrl,
}: {
  /** Prefills / locks the client. Required when `customers` is omitted. */
  customerId?: string;
  /** When provided, shows a Cliente select (dashboard / vehículos/nuevo). */
  customers?: VehicleFormCustomerOption[];
  vehicle?: VehicleRecord;
  backHref: string;
  existingCoverUrl?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [cover, setCover] = useState<ProcessedWorkshopImage | null>(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    initialCustomerId ?? "",
  );
  const [customerError, setCustomerError] = useState<string | undefined>();
  const form = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleFormSchema),
    defaultValues: vehicle ? toFormValues(vehicle) : emptyValues(),
  });

  const title = vehicle ? copy.vehicles.edit : copy.vehicles.add;
  const hasExistingCover =
    Boolean(vehicle?.coverImagePath) && !removeCover && !cover;
  // From the client's module (or edit): client is known — hide the field.
  const showCustomerField = Boolean(customers) && !vehicle;

  return (
    <div className="mx-auto grid max-w-xl gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl tracking-[0.04em]">{title}</h1>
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
              const resolvedCustomerId = showCustomerField
                ? selectedCustomerId
                : (initialCustomerId ?? "");

              if (!vehicle && !resolvedCustomerId) {
                setCustomerError(copy.vehicles.errors.customer);
                return;
              }
              setCustomerError(undefined);

              startTransition(async () => {
                try {
                  const result = vehicle
                    ? await updateVehicle(vehicle.id, values)
                    : await createVehicle(resolvedCustomerId, values);

                  if (!result || "error" in result) {
                    toast.error(result?.error ?? copy.vehicles.errors.save);
                    return;
                  }

                  const vehicleId = result.id;

                  if (cover) {
                    const data = new FormData();
                    data.set("file", cover.file, cover.file.name);
                    const coverResult = await catchActionError(
                      () => upsertVehicleCover(vehicleId, data),
                      copy.photos.errors.upload,
                    );
                    if (coverResult.error) {
                      toast.error(coverResult.error);
                      router.push(routes.vehicle(vehicleId));
                      router.refresh();
                      return;
                    }
                  } else if (removeCover && vehicle?.coverImagePath) {
                    const data = new FormData();
                    data.set("remove", "true");
                    const coverResult = await catchActionError(
                      () => upsertVehicleCover(vehicleId, data),
                      copy.photos.errors.upload,
                    );
                    if (coverResult.error) {
                      toast.error(coverResult.error);
                      router.push(routes.vehicle(vehicleId));
                      router.refresh();
                      return;
                    }
                  }

                  toast.success(copy.vehicles.saved);
                  router.push(routes.vehicle(vehicleId));
                  router.refresh();
                } catch {
                  toast.error(copy.vehicles.errors.save);
                }
              });
            })}
          >
            {showCustomerField ? (
              <Field
                id="customerId"
                label={copy.vehicles.customer}
                error={customerError}
              >
                <Select
                  value={selectedCustomerId || undefined}
                  onValueChange={(value) => {
                    setSelectedCustomerId(value);
                    setCustomerError(undefined);
                  }}
                  disabled={pending || (customers?.length ?? 0) === 0}
                >
                  <SelectTrigger id="customerId" className={inputClass}>
                    <SelectValue
                      placeholder={copy.vehicles.pickCustomerPlaceholder}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {(customers ?? []).map((customer) => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {customer.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : null}
            <div className="grid gap-2">
              <ImagePicker
                label={copy.vehicles.coverPhoto}
                value={cover}
                onChange={(image) => {
                  setCover(image);
                  if (image) {
                    setRemoveCover(false);
                  }
                }}
                hasExisting={hasExistingCover}
                onRemoveExisting={() => {
                  setRemoveCover(true);
                  setCover(null);
                }}
                disabled={pending}
              />
              {hasExistingCover && existingCoverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
                <img
                  src={existingCoverUrl}
                  alt={copy.vehicles.coverPhoto}
                  className="max-h-56 w-full rounded-lg border object-contain bg-muted/40"
                />
              ) : null}
              <p className="text-sm text-muted-foreground">
                {copy.vehicles.coverPhotoHint}
              </p>
            </div>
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
      <InlineError>{error}</InlineError>
    </div>
  );
}
