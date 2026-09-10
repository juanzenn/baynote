import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";

export default function Loading() {
  return (
    <div
      className="flex flex-1 flex-col gap-6 px-6 py-10"
      role="status"
      aria-busy="true"
      aria-label={copy.common.loading}
    >
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-24 w-full max-w-3xl rounded-xl" />
      <Skeleton className="h-48 w-full max-w-3xl rounded-xl" />
    </div>
  );
}
