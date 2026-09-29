"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  PaymentMethodFieldsEditor,
  paymentDestinationToFormValues,
} from "@/components/payment-method-fields-editor";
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
  archiveProvider,
  createProvider,
  restoreProvider,
  updateProvider,
} from "@/lib/actions/providers";
import { copy } from "@/lib/copy";
import {
  serviceProviderKinds,
  type PaymentDestinationRow,
  type ServiceProviderKind,
} from "@/lib/economics-types";
import { routes } from "@/lib/routes";
import {
  providerFormSchema,
  type ProviderFormValues,
} from "@/lib/validations/providers";

const inputClass = "h-10 text-base";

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
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <InlineError>{error}</InlineError>
    </div>
  );
}

export function ProviderForm({
  provider,
  methods,
}: {
  provider?: {
    id: string;
    name: string;
    kind: ServiceProviderKind;
    notes: string | null;
    status: "active" | "archived";
  };
  methods: PaymentDestinationRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<ProviderFormValues>({
    resolver: zodResolver(providerFormSchema),
    defaultValues: {
      name: provider?.name ?? "",
      kind: provider?.kind ?? "delivery",
      notes: provider?.notes ?? "",
      methods: paymentDestinationToFormValues(methods),
    },
  });

  return (
    <form
      className="grid gap-5"
      onSubmit={form.handleSubmit((values) => {
        startTransition(async () => {
          const result = provider
            ? await updateProvider(provider.id, values)
            : await createProvider(values);
          if (result && "error" in result && result.error) {
            toast.error(result.error);
            return;
          }
          toast.success(result.success);
          router.push(routes.providers);
          router.refresh();
        });
      })}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="provider-name"
          label={copy.providers.name}
          error={form.formState.errors.name?.message}
        >
          <Input
            id="provider-name"
            className={inputClass}
            placeholder={copy.providers.namePlaceholder}
            {...form.register("name")}
          />
        </Field>
        <Field
          id="provider-kind"
          label={copy.providers.kind}
          error={form.formState.errors.kind?.message}
        >
          <Select
            value={form.watch("kind")}
            onValueChange={(value) =>
              form.setValue("kind", value as ServiceProviderKind, {
                shouldDirty: true,
              })
            }
          >
            <SelectTrigger id="provider-kind" className={inputClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {serviceProviderKinds.map((kind) => (
                <SelectItem key={kind} value={kind}>
                  {copy.providers.kinds[kind]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <Field
        id="provider-notes"
        label={copy.providers.notes}
        error={form.formState.errors.notes?.message}
      >
        <Textarea
          id="provider-notes"
          className="min-h-24 text-base"
          placeholder={copy.providers.notesPlaceholder}
          {...form.register("notes")}
        />
      </Field>

      <div className="grid gap-2">
        <p className="text-sm font-medium">{copy.providers.destinations}</p>
        <InlineError>
          {typeof form.formState.errors.methods?.message === "string"
            ? form.formState.errors.methods.message
            : form.formState.errors.methods?.root?.message}
        </InlineError>
        <PaymentMethodFieldsEditor form={form} idPrefix="provider" />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-9 w-fit" disabled={pending}>
          {pending ? copy.common.loading : copy.providers.save}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-9 w-fit"
          disabled={pending}
          onClick={() => router.push(routes.providers)}
        >
          {copy.common.cancel}
        </Button>
        {provider && provider.status === "active" ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="h-9 w-fit"
                disabled={pending}
              >
                {copy.providers.archive}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {copy.providers.archiveConfirmTitle}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {copy.providers.archiveConfirmBody}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{copy.common.cancel}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    startTransition(async () => {
                      const result = await archiveProvider(provider.id);
                      if (result && "error" in result && result.error) {
                        toast.error(result.error);
                        return;
                      }
                      toast.success(result.success);
                      router.push(routes.providers);
                      router.refresh();
                    });
                  }}
                >
                  {copy.providers.archiveConfirmAction}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
        {provider && provider.status === "archived" ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 w-fit"
            disabled={pending}
            onClick={() => {
              startTransition(async () => {
                const result = await restoreProvider(provider.id);
                if (result && "error" in result && result.error) {
                  toast.error(result.error);
                  return;
                }
                toast.success(result.success);
                router.refresh();
              });
            }}
          >
            {copy.providers.restore}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
