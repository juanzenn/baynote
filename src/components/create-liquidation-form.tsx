"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { createLiquidation } from "@/lib/actions/liquidations";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import { routes } from "@/lib/routes";

export function CreateLiquidationForm({
  customers,
}: {
  customers: {
    id: string;
    name: string;
    freeCount: number;
    freeTotalCents: number;
  }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="grid max-w-lg gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const customerId = String(form.get("customerId") ?? "");
        startTransition(async () => {
          const result = await createLiquidation({ customerId });
          if (result && "error" in result && result.error) {
            toast.error(result.error);
            return;
          }
          if (!("id" in result) || !result.id) {
            toast.error(copy.liquidations.errors.create);
            return;
          }
          toast.success(result.success);
          router.push(routes.liquidation(result.id));
        });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="customerId">{copy.liquidations.customer}</Label>
        <select
          id="customerId"
          name="customerId"
          required
          className="h-10 border border-border bg-background px-3 text-sm"
          defaultValue=""
        >
          <option value="" disabled>
            {copy.liquidations.customerPlaceholder}
          </option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name} · {customer.freeCount} · $
              {centsToDollarString(customer.freeTotalCents)}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" className="h-9 w-fit" disabled={pending}>
        {pending ? copy.common.loading : copy.liquidations.create}
      </Button>
    </form>
  );
}
