"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";

export function ShareJobLinkButton({ shareToken }: { shareToken: string }) {
  const [pending, setPending] = useState(false);

  async function onCopy() {
    setPending(true);
    try {
      const url = new URL(routes.publicJob(shareToken), window.location.origin);
      await navigator.clipboard.writeText(url.toString());
      toast.success(copy.share.linkCopied);
    } catch {
      toast.error(copy.share.copyFailed);
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={onCopy}
      disabled={pending}
    >
      {pending ? copy.common.loading : copy.share.copyLink}
    </Button>
  );
}
