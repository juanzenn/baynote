"use client";

import { PageError } from "@/components/empty-state";
import { copy } from "@/lib/copy";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <PageError
      title={copy.common.errorTitle}
      body={copy.common.errorBody}
      onRetry={reset}
      retryLabel={copy.common.retry}
    />
  );
}
