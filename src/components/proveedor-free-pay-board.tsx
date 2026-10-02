"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { assignOweLines, payProveedor } from "@/lib/actions/owe-lines";
import { copy } from "@/lib/copy";
import { destinationLabel } from "@/lib/destination-label";
import { centsToDollarString } from "@/lib/money";
import type { OweLineRow } from "@/lib/owe-line-types";
import type { PaymentDestinationRow } from "@/lib/economics-types";
import { routes } from "@/lib/routes";
import { OweKindBadge } from "@/components/owe-kind-badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

type ProviderOption = {
  id: string;
  name: string;
  destinations: PaymentDestinationRow[];
};

/**
 * Free owe lines: pick a provider + destination and pay in one step
 * (assign → paid). Optional assign-to-member for Nómina.
 */
export function ProveedorFreePayBoard({
  lines,
  providers,
  members,
  title = copy.providers.freeTitle,
}: {
  lines: OweLineRow[];
  providers: ProviderOption[];
  members: { userId: string; displayName: string }[];
  title?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(lines.map((line) => line.id)),
  );
  const [providerId, setProviderId] = useState(providers[0]?.id ?? "");
  const [memberUserId, setMemberUserId] = useState(members[0]?.userId ?? "");
  const [destinationId, setDestinationId] = useState(
    providers[0]?.destinations[0]?.id ?? "",
  );

  const selectedProvider = useMemo(
    () => providers.find((p) => p.id === providerId) ?? null,
    [providers, providerId],
  );
  const destinations = selectedProvider?.destinations ?? [];

  const selectedLines = lines.filter((line) => selected.has(line.id));
  const selectedTotal = selectedLines.reduce(
    (sum, line) => sum + line.amountCents,
    0,
  );
  const hasSelection = selected.size > 0;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll(on: boolean) {
    setSelected(on ? new Set(lines.map((line) => line.id)) : new Set());
  }

  function onProviderChange(nextId: string) {
    setProviderId(nextId);
    const next = providers.find((p) => p.id === nextId);
    setDestinationId(next?.destinations[0]?.id ?? "");
  }

  function onPay() {
    startTransition(async () => {
      const result = await payProveedor({
        providerId,
        lineIds: [...selected],
        destinationId,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success);
      setSelected(new Set());
      router.refresh();
    });
  }

  function onAssignMember() {
    startTransition(async () => {
      const result = await assignOweLines({
        lineIds: [...selected],
        assigneeKind: "member",
        memberUserId,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success);
      setSelected(new Set());
      router.refresh();
    });
  }

  return (
    <div className="grid gap-3 border border-border px-4 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="grid gap-0.5">
          <p className="font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">
            {copy.providers.lineCount(lines.length)} · {formatUsd(
              lines.reduce((sum, line) => sum + line.amountCents, 0),
            )}
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <button
            type="button"
            className="underline-offset-2 hover:underline"
            onClick={() => selectAll(true)}
          >
            {copy.providers.selectAll}
          </button>
          <button
            type="button"
            className="underline-offset-2 hover:underline"
            onClick={() => selectAll(false)}
          >
            {copy.providers.selectNone}
          </button>
        </div>
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {lines.map((line) => {
          const isOn = selected.has(line.id);
          return (
            <li key={line.id}>
              <button
                type="button"
                onClick={() => toggle(line.id)}
                aria-pressed={isOn}
                className={cn(
                  "flex h-full w-full flex-col gap-2 border px-3 py-3 text-left transition-colors",
                  isOn
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/40",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 font-medium leading-snug">{line.label}</p>
                  <p className="numeric shrink-0 text-sm font-medium">
                    {formatUsd(line.amountCents)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  <OweKindBadge kind={line.kind} />
                  {line.customerName ? <span>· {line.customerName}</span> : null}
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {providers.length === 0 ? (
        <div className="grid gap-2 text-sm text-muted-foreground">
          <p>{copy.providers.noProvidersForPay}</p>
          <Button asChild variant="outline" className="w-fit">
            <Link href={routes.providerNew}>{copy.providers.add}</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground">
            {copy.providers.freePayHint}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="grid gap-1.5">
              <label className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                {copy.assignOwe.provider}
              </label>
              <Select value={providerId} onValueChange={onProviderChange}>
                <SelectTrigger>
                  <SelectValue
                    placeholder={copy.assignOwe.providerPlaceholder}
                  />
                </SelectTrigger>
                <SelectContent>
                  {providers.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {destinations.length === 0 ? (
              <div className="grid gap-2 text-sm text-muted-foreground sm:col-span-2 lg:col-span-2">
                <p>{copy.providers.noDestinations}</p>
                {providerId ? (
                  <Button asChild variant="outline" className="w-fit">
                    <Link href={routes.providerEdit(providerId)}>
                      {copy.providers.openEdit}
                    </Link>
                  </Button>
                ) : null}
              </div>
            ) : (
              <>
                <div className="grid gap-1.5">
                  <label className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                    {copy.providers.destination}
                  </label>
                  <Select
                    value={destinationId}
                    onValueChange={setDestinationId}
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={copy.providers.destinationPlaceholder}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {destinations.map((dest) => (
                        <SelectItem key={dest.id} value={dest.id}>
                          {destinationLabel(dest.kind, dest)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <p className="text-sm">
                    <span className="text-muted-foreground">
                      {copy.providers.selectedTotal}:{" "}
                    </span>
                    <span className="numeric font-medium">
                      {formatUsd(selectedTotal)}
                    </span>
                  </p>
                  <Button
                    type="button"
                    disabled={
                      pending ||
                      !hasSelection ||
                      !providerId ||
                      !destinationId
                    }
                    onClick={onPay}
                  >
                    {pending ? copy.providers.paying : copy.providers.pay}
                  </Button>
                </div>
              </>
            )}
          </div>

          {members.length > 0 ? (
            <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div className="grid gap-1.5">
                <label className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  {copy.providers.assignMemberHint}
                </label>
                <Select value={memberUserId} onValueChange={setMemberUserId}>
                  <SelectTrigger>
                    <SelectValue
                      placeholder={copy.assignOwe.memberPlaceholder}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {members.map((m) => (
                      <SelectItem key={m.userId} value={m.userId}>
                        {m.displayName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={pending || !hasSelection || !memberUserId}
                onClick={onAssignMember}
              >
                {pending
                  ? copy.assignOwe.assigning
                  : copy.providers.assignMember}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
