"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";

/** Print / Save-as-PDF controls; hidden when the browser print stylesheet applies. */
export function PrintQuoteActions({ recordId }: { recordId: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Button type="button" onClick={() => window.print()}>
        {copy.quotePdf.print}
      </Button>
      <Button asChild variant="outline">
        <Link href={routes.work(recordId)}>{copy.quotePdf.backToJob}</Link>
      </Button>
      <p className="basis-full text-sm text-muted-foreground">
        {copy.quotePdf.printHint}
      </p>
    </div>
  );
}
