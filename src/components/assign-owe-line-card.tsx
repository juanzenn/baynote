"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { assignOweLine } from "@/lib/actions/owe-lines";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import type { OweLineRow } from "@/lib/owe-line-types";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

export function AssignOweLineCard({
  line,
  members,
  providers,
}: {
  line: OweLineRow;
  members: { userId: string; displayName: string }[];
  providers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [assigneeKind, setAssigneeKind] = useState<"member" | "provider">(
    "member",
  );
  const [memberUserId, setMemberUserId] = useState(members[0]?.userId ?? "");
  const [providerId, setProviderId] = useState(providers[0]?.id ?? "");

  function onAssign() {
    startTransition(async () => {
      const result = await assignOweLine({
        lineId: line.id,
        assigneeKind,
        memberUserId: assigneeKind === "member" ? memberUserId : undefined,
        providerId: assigneeKind === "provider" ? providerId : undefined,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success);
      router.refresh();
    });
  }

  const canAssign =
    assigneeKind === "member"
      ? Boolean(memberUserId)
      : Boolean(providerId);

  return (
    <li className="grid gap-3 border border-border px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0 gap-0.5">
          <p className="font-medium">{line.label}</p>
          <p className="text-xs text-muted-foreground">
            {copy.oweLines.kinds[line.kind]}
            {line.customerName ? ` · ${line.customerName}` : ""}
            {line.workerNameSnapshot
              ? ` · ${line.workerNameSnapshot}`
              : ""}
          </p>
        </div>
        <p className="numeric text-sm font-medium">
          {formatUsd(line.amountCents)}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
        <div className="grid gap-1.5">
          <label className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
            {copy.assignOwe.assignTo}
          </label>
          <Select
            value={assigneeKind}
            onValueChange={(value) =>
              setAssigneeKind(value as "member" | "provider")
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="member">{copy.assignOwe.member}</SelectItem>
              <SelectItem value="provider">{copy.assignOwe.provider}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {assigneeKind === "member" ? (
          <div className="grid gap-1.5">
            <label className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {copy.assignOwe.member}
            </label>
            {members.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {copy.assignOwe.noMembers}
              </p>
            ) : (
              <Select value={memberUserId} onValueChange={setMemberUserId}>
                <SelectTrigger>
                  <SelectValue placeholder={copy.assignOwe.memberPlaceholder} />
                </SelectTrigger>
                <SelectContent>
                  {members.map((m) => (
                    <SelectItem key={m.userId} value={m.userId}>
                      {m.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        ) : (
          <div className="grid gap-1.5">
            <label className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {copy.assignOwe.provider}
            </label>
            {providers.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {copy.assignOwe.noProviders}
              </p>
            ) : (
              <Select value={providerId} onValueChange={setProviderId}>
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
            )}
          </div>
        )}

        <Button
          type="button"
          disabled={pending || !canAssign}
          onClick={onAssign}
        >
          {pending ? copy.common.loading : copy.assignOwe.assign}
        </Button>
      </div>
    </li>
  );
}
