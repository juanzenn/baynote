"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  PaymentMethodFieldsEditor,
  paymentDestinationToFormValues,
} from "@/components/payment-method-fields-editor";
import { Button } from "@/components/ui/button";
import { upsertMemberPaymentMethods } from "@/lib/actions/member-payment-methods";
import { copy } from "@/lib/copy";
import type { PaymentDestinationRow } from "@/lib/economics-types";
import { routes } from "@/lib/routes";
import {
  memberPaymentMethodsSchema,
  type MemberPaymentMethodsValues,
} from "@/lib/validations/member-payment-methods";

export function MemberDestinosForm({
  memberUserId,
  methods,
}: {
  memberUserId: string;
  methods: PaymentDestinationRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<MemberPaymentMethodsValues>({
    resolver: zodResolver(memberPaymentMethodsSchema),
    defaultValues: {
      memberUserId,
      methods: paymentDestinationToFormValues(methods),
    },
  });

  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit((values) => {
        startTransition(async () => {
          const result = await upsertMemberPaymentMethods(values);
          if (result && "error" in result && result.error) {
            toast.error(result.error);
            return;
          }
          toast.success(result.success);
          router.push(routes.destinos);
          router.refresh();
        });
      })}
    >
      <input type="hidden" {...form.register("memberUserId")} />
      <PaymentMethodFieldsEditor form={form} idPrefix="member" />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-9 w-fit" disabled={pending}>
          {pending ? copy.common.loading : copy.destinos.save}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-9 w-fit"
          disabled={pending}
          onClick={() => router.push(routes.destinos)}
        >
          {copy.common.cancel}
        </Button>
      </div>
    </form>
  );
}
