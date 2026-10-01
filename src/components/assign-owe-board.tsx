"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { assignOweLines } from "@/lib/actions/owe-lines";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import type { OweLineRow } from "@/lib/owe-line-types";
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

function AssignOweLineCard({
  line,
  selected,
  onToggle,
}: {
  line: OweLineRow;
  selected: boolean;
  onToggle: () => void;
}) {
  const metaBits = [line.customerName, line.workerNameSnapshot].filter(Boolean);

  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={selected}
        className={cn(
          "flex h-full w-full flex-col gap-2 border px-3 py-3 text-left transition-colors",
          selected
            ? "border-primary bg-primary/5"
            : "border-border hover:bg-muted/40",
        )}
      >
        <div className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={selected}
            readOnly
            tabIndex={-1}
            aria-hidden
            className="mt-1 size-4 shrink-0 accent-primary pointer-events-none"
          />
          <div className="grid min-w-0 flex-1 gap-1">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 font-medium leading-snug">{line.label}</p>
              <p className="numeric shrink-0 text-sm font-medium">
                {formatUsd(line.amountCents)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <OweKindBadge kind={line.kind} />
              {metaBits.length > 0 ? (
                <span className="text-xs text-muted-foreground">
                  · {metaBits.join(" · ")}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </button>
    </li>
  );
}

export function AssignOweBoard({
  lines,
  members,
  providers,
}: {
  lines: OweLineRow[];
  members: { userId: string; displayName: string }[];
  providers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [assigneeKind, setAssigneeKind] = useState<"member" | "provider">(
    "member",
  );
  const [memberUserId, setMemberUserId] = useState(members[0]?.userId ?? "");
  const [providerId, setProviderId] = useState(providers[0]?.id ?? "");

  const selectedLines = useMemo(
    () => lines.filter((line) => selected.has(line.id)),
    [lines, selected],
  );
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

  const canAssign =
    hasSelection &&
    (assigneeKind === "member"
      ? Boolean(memberUserId)
      : Boolean(providerId));

  function onAssign() {
    startTransition(async () => {
      const result = await assignOweLines({
        lineIds: [...selected],
        assigneeKind,
        memberUserId: assigneeKind === "member" ? memberUserId : undefined,
        providerId: assigneeKind === "provider" ? providerId : undefined,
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
    <div className={cn("grid gap-3", hasSelection && "pb-36 md:pb-28")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{copy.assignOwe.pickHint}</p>
        <div className="flex gap-2 text-xs">
          <button
            type="button"
            className="underline-offset-2 hover:underline"
            onClick={() => selectAll(true)}
          >
            {copy.assignOwe.selectAll}
          </button>
          <button
            type="button"
            className="underline-offset-2 hover:underline"
            onClick={() => selectAll(false)}
          >
            {copy.assignOwe.selectNone}
          </button>
        </div>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {lines.map((line) => (
          <AssignOweLineCard
            key={line.id}
            line={line}
            selected={selected.has(line.id)}
            onToggle={() => toggle(line.id)}
          />
        ))}
      </ul>

      {hasSelection ? (
        <div
          className={cn(
            "fixed inset-x-0 z-40 border-t border-border bg-background/95 px-3 py-3 backdrop-blur",
            "bottom-[calc(3.75rem+env(safe-area-inset-bottom))] md:bottom-0 md:pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          )}
          role="region"
          aria-label={copy.assignOwe.assign}
        >
          <div className="mx-auto flex max-w-3xl flex-wrap items-end justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-end gap-2">
              <div className="grid w-[8.5rem] gap-1 sm:w-36">
                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  {copy.assignOwe.assignTo}
                </label>
                <Select
                  value={assigneeKind}
                  onValueChange={(value) =>
                    setAssigneeKind(value as "member" | "provider")
                  }
                >
                  <SelectTrigger className="h-9 bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">
                      {copy.assignOwe.member}
                    </SelectItem>
                    <SelectItem value="provider">
                      {copy.assignOwe.provider}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {assigneeKind === "member" ? (
                <div className="grid w-[9.5rem] gap-1 sm:w-40">
                  <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    {copy.assignOwe.member}
                  </label>
                  {members.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {copy.assignOwe.noMembers}
                    </p>
                  ) : (
                    <Select
                      value={memberUserId}
                      onValueChange={setMemberUserId}
                    >
                      <SelectTrigger className="h-9 bg-background">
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
                  )}
                </div>
              ) : (
                <div className="grid w-[9.5rem] gap-1 sm:w-40">
                  <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    {copy.assignOwe.provider}
                  </label>
                  {providers.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {copy.assignOwe.noProviders}
                    </p>
                  ) : (
                    <Select value={providerId} onValueChange={setProviderId}>
                      <SelectTrigger className="h-9 bg-background">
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
            </div>

            <div className="ml-auto grid justify-items-end gap-1">
              <p className="text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground">
                  {copy.assignOwe.selectedCount(selected.size)}
                </span>
                {" · "}
                {copy.assignOwe.selectedTotal}{" "}
                <span className="numeric text-foreground">
                  {formatUsd(selectedTotal)}
                </span>
              </p>
              <Button
                type="button"
                className="h-9 min-w-28"
                disabled={pending || !canAssign}
                onClick={onAssign}
              >
                {pending ? copy.assignOwe.assigning : copy.assignOwe.assign}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
