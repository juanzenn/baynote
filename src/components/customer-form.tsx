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
import { createCustomer, updateCustomer } from "@/lib/actions/customers";
import { copy } from "@/lib/copy";
import type { CustomerRecord } from "@/lib/customers";
import { routes } from "@/lib/routes";
import {
  customerFormSchema,
  preferredContactValues,
  type CustomerFormValues,
} from "@/lib/validations/customers";

const inputClass = "h-10 text-base";

function emptyValues(): CustomerFormValues {
  return {
    name: "",
    phone: "",
    email: "",
    address: "",
    notes: "",
    preferredContact: "either",
  };
}

function toFormValues(customer: CustomerRecord): CustomerFormValues {
  return {
    name: customer.name,
    phone: customer.phone ?? "",
    email: customer.email ?? "",
    address: customer.address ?? "",
    notes: customer.notes ?? "",
    preferredContact: customer.preferredContact,
  };
}

export function CustomerForm({
  customer,
}: {
  customer?: CustomerRecord;
}) {
  const [pending, startTransition] = useTransition();
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: customer ? toFormValues(customer) : emptyValues(),
  });

  const title = customer ? copy.customers.edit : copy.customers.add;

  return (
    <div className="mx-auto grid max-w-xl gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl tracking-[0.04em]">{title}</h1>
        <Button asChild variant="outline" className="h-10">
          <Link href={routes.customers}>{copy.customers.backToList}</Link>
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
                const result = customer
                  ? await updateCustomer(customer.id, values)
                  : await createCustomer(values);
                if (result?.error) {
                  toast.error(result.error);
                }
              });
            })}
          >
            <Field
              id="name"
              label={copy.customers.name}
              error={form.formState.errors.name?.message}
            >
              <Input
                id="name"
                className={inputClass}
                autoComplete="name"
                {...form.register("name")}
              />
            </Field>
            <Field
              id="phone"
              label={copy.customers.phone}
              error={form.formState.errors.phone?.message}
            >
              <Input
                id="phone"
                type="tel"
                className={inputClass}
                autoComplete="tel"
                {...form.register("phone")}
              />
            </Field>
            <Field
              id="email"
              label={copy.customers.email}
              error={form.formState.errors.email?.message}
            >
              <Input
                id="email"
                type="email"
                className={inputClass}
                autoComplete="email"
                {...form.register("email")}
              />
            </Field>
            <Field
              id="address"
              label={copy.customers.address}
              error={form.formState.errors.address?.message}
            >
              <Input
                id="address"
                className={inputClass}
                autoComplete="street-address"
                {...form.register("address")}
              />
            </Field>
            <Field
              id="preferredContact"
              label={copy.customers.preferredContact}
              error={form.formState.errors.preferredContact?.message}
            >
              <Controller
                control={form.control}
                name="preferredContact"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="preferredContact" className={inputClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {preferredContactValues.map((value) => (
                        <SelectItem key={value} value={value}>
                          {copy.customers.preferredContactOptions[value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            <Field
              id="notes"
              label={copy.customers.notes}
              error={form.formState.errors.notes?.message}
            >
              <Textarea id="notes" rows={4} {...form.register("notes")} />
            </Field>
            <Button type="submit" className="h-10" disabled={pending}>
              {pending ? copy.common.loading : copy.customers.save}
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
