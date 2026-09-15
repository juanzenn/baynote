"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createWorkshopInvite,
  revokeWorkshopInvite,
  type TeamMember,
} from "@/lib/actions/team";
import { copy } from "@/lib/copy";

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

function Section({
  index,
  title,
  hint,
  children,
}: {
  index: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="border border-border">
      <div className="flex items-baseline gap-3 bg-foreground px-4 py-3 text-background">
        <span className="stat-value text-2xl">{index}</span>
        <div className="grid gap-0.5">
          <h2 className="heading-section">{title}</h2>
          {hint ? (
            <p className="text-[11px] text-background/70">{hint}</p>
          ) : null}
        </div>
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function TeamSection({
  index,
  workshopId,
  members,
  activeInviteExpiresAt,
}: {
  index: string;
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
    <Section index={index} title={copy.team.title} hint={copy.team.hint}>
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
                <span className="text-xs uppercase tracking-wide text-muted-foreground">
                  {member.role === "owner"
                    ? copy.team.roleOwner
                    : copy.team.roleMember}
                </span>
              </li>
            ))}
          </ul>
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
    </Section>
  );
}
