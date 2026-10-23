"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { SettingsSection } from "@/components/settings-section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createWorkshopInvite,
  revokeWorkshopInvite,
  updateMemberRole,
  type TeamMember,
} from "@/lib/actions/team";
import { copy } from "@/lib/copy";
import {
  assignableWorkshopRoles,
  type AssignableWorkshopRole,
} from "@/lib/workshop-roles";

const inputClass = "h-10 text-base";

type StoredInviteLink = {
  url: string;
  expiresAt: string;
};

function inviteStorageKey(workshopId: string) {
  return `baynote.invite.${workshopId}`;
}

function readStoredInviteLink(workshopId: string): StoredInviteLink | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(inviteStorageKey(workshopId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as StoredInviteLink;
    if (
      !parsed?.url ||
      !parsed?.expiresAt ||
      new Date(parsed.expiresAt).getTime() <= Date.now()
    ) {
      window.localStorage.removeItem(inviteStorageKey(workshopId));
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredInviteLink(workshopId: string, invite: StoredInviteLink) {
  window.localStorage.setItem(
    inviteStorageKey(workshopId),
    JSON.stringify(invite),
  );
}

function clearStoredInviteLink(workshopId: string) {
  window.localStorage.removeItem(inviteStorageKey(workshopId));
}

const assignableRoleLabels: Record<AssignableWorkshopRole, string> = {
  member: copy.team.roleMember,
  administrator: copy.team.roleAdministrator,
};

function MemberRoleSelect({ member }: { member: TeamMember }) {
  const [pending, startTransition] = useTransition();
  const [role, setRole] = useState<AssignableWorkshopRole>(
    member.role === "administrator" ? "administrator" : "member",
  );

  return (
    <Select
      value={role}
      disabled={pending}
      onValueChange={(next) => {
        const nextRole = next as AssignableWorkshopRole;
        if (nextRole === role) return;
        const previous = role;
        setRole(nextRole);
        startTransition(async () => {
          const result = await updateMemberRole({
            userId: member.userId,
            role: nextRole,
          });
          if ("error" in result) {
            setRole(previous);
            toast.error(result.error);
            return;
          }
          toast.success(result.success);
        });
      }}
    >
      <SelectTrigger
        className="h-8 w-40 text-xs"
        aria-label={`${copy.team.roleLabel}: ${
          member.displayName?.trim() || copy.settings.displayNamePlaceholder
        }`}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {assignableWorkshopRoles.map((value) => (
          <SelectItem key={value} value={value}>
            {assignableRoleLabels[value]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function TeamSection({
  index = "01",
  workshopId,
  members,
  activeInviteExpiresAt,
}: {
  index?: string;
  workshopId: string;
  members: TeamMember[];
  activeInviteExpiresAt: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(
    activeInviteExpiresAt,
  );

  useEffect(() => {
    if (!activeInviteExpiresAt) {
      clearStoredInviteLink(workshopId);
      setInviteUrl(null);
      setExpiresAt(null);
      return;
    }

    setExpiresAt(activeInviteExpiresAt);
    const stored = readStoredInviteLink(workshopId);
    if (stored) {
      setInviteUrl(stored.url);
      // Prefer server expiry if the invite was regenerated elsewhere.
      setExpiresAt(activeInviteExpiresAt);
    } else {
      setInviteUrl(null);
    }
  }, [workshopId, activeInviteExpiresAt]);

  return (
    <SettingsSection index={index} title={copy.team.title} hint={copy.team.hint}>
      <div className="grid gap-5">
        <div className="grid gap-2">
          <p className="text-sm font-medium">{copy.team.members}</p>
          <ul className="divide-y divide-border border border-border">
            {members.map((member) => (
              <li
                key={member.userId}
                className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2"
              >
                <div className="grid gap-0.5">
                  <span className="text-sm font-medium">
                    {member.displayName?.trim() ||
                      copy.settings.displayNamePlaceholder}
                  </span>
                  {member.email ? (
                    <span className="numeric text-xs text-muted-foreground">
                      {member.email}
                    </span>
                  ) : null}
                </div>
                {member.role === "owner" ? (
                  <span className="text-xs uppercase tracking-wide text-muted-foreground">
                    {copy.team.roleOwner}
                  </span>
                ) : (
                  <MemberRoleSelect member={member} />
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{copy.team.roleHint}</p>
        </div>

        <div className="grid gap-3 border-t border-border pt-4">
          <p className="text-sm font-medium">{copy.team.invite}</p>
          {expiresAt && !inviteUrl ? (
            <p className="text-sm text-muted-foreground">
              {copy.team.inviteActiveMissingLink} · {copy.team.expiresAt}{" "}
              <span className="numeric">
                {new Date(expiresAt).toLocaleString("es")}
              </span>
            </p>
          ) : null}
          {inviteUrl ? (
            <div className="grid gap-2">
              <p className="text-sm text-primary">{copy.team.created}</p>
              <Input
                readOnly
                className={`${inputClass} numeric text-xs`}
                value={inviteUrl}
                onFocus={(event) => event.currentTarget.select()}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  className="h-9"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(inviteUrl);
                      toast.success(copy.team.copied);
                    } catch {
                      toast.error(copy.team.errors.copy);
                    }
                  }}
                >
                  {copy.team.copyLink}
                </Button>
              </div>
              {expiresAt ? (
                <p className="text-xs text-muted-foreground">
                  {copy.team.expiresAt}{" "}
                  <span className="numeric">
                    {new Date(expiresAt).toLocaleString("es")}
                  </span>
                </p>
              ) : null}
            </div>
          ) : !expiresAt ? (
            <p className="text-sm text-muted-foreground">{copy.team.noInvite}</p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="h-9"
              disabled={pending}
              onClick={() => {
                startTransition(async () => {
                  const result = await createWorkshopInvite();
                  if ("error" in result) {
                    toast.error(result.error);
                    return;
                  }
                  const next = {
                    url: result.invite.url,
                    expiresAt: result.invite.expiresAt,
                  };
                  writeStoredInviteLink(workshopId, next);
                  setInviteUrl(next.url);
                  setExpiresAt(next.expiresAt);
                  toast.success(copy.team.created);
                });
              }}
            >
              {pending
                ? copy.common.loading
                : expiresAt
                  ? copy.team.regenerateInvite
                  : copy.team.createInvite}
            </Button>
            {expiresAt ? (
              <Button
                type="button"
                variant="outline"
                className="h-9"
                disabled={pending}
                onClick={() => {
                  startTransition(async () => {
                    const result = await revokeWorkshopInvite();
                    if ("error" in result) {
                      toast.error(result.error);
                      return;
                    }
                    clearStoredInviteLink(workshopId);
                    setInviteUrl(null);
                    setExpiresAt(null);
                    toast.success(result.success);
                  });
                }}
              >
                {copy.team.revokeInvite}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </SettingsSection>
  );
}
