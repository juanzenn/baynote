"use client";

import Link from "next/link";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";

/** Print / Save-as-PDF controls; hidden when the browser print stylesheet applies. */
export function PrintQuoteActions({
  recordId,
  autoPrint = false,
}: {
  recordId: string;
  /** When true (e.g. `?print=1` from job detail), open the browser print dialog once content is ready. */
  autoPrint?: boolean;
}) {
  useEffect(() => {
    if (!autoPrint) {
      return;
    }

    // Delay past paint; cleanup cancels the first Strict Mode effect so print runs once.
    const timeoutId = window.setTimeout(() => {
      window.print();

      const url = new URL(window.location.href);
      if (url.searchParams.has("print")) {
        url.searchParams.delete("print");
        const next = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState({}, "", next);
      }
    }, 100);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [autoPrint]);

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Button type="button" onClick={() => window.print()}>
        {copy.quotePdf.print}
      </Button>
      <Button asChild variant="outline">
        <Link href={routes.work(recordId)}>{copy.quotePdf.backToJob}</Link>
      </Button>
      <p className="basis-full text-sm text-muted-foreground">
        {autoPrint ? copy.quotePdf.printHintAuto : copy.quotePdf.printHint}
      </p>
    </div>
  );
}
