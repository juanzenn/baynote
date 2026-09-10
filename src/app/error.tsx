"use client";

import { copy } from "@/lib/copy";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <h1 className="text-3xl">{copy.common.errorTitle}</h1>
      <p className="text-muted-foreground">{copy.common.errorBody}</p>
      <button
        type="button"
        className="text-primary underline-offset-4 hover:underline"
        onClick={() => reset()}
      >
        {copy.common.retry}
      </button>
    </main>
  );
}
