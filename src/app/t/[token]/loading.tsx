import {
  SkeletonBusy,
  SkeletonDetailSection,
  SkeletonTitle,
} from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";

/** Public `/t/[token]` share view loading placeholder. */
export default function PublicJobShareLoading() {
  return (
    <SkeletonBusy
      className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8"
      label={copy.common.loading}
    >
      <div className="grid gap-2 border-b border-border pb-4">
        <Skeleton className="h-3 w-28" />
        <div className="flex flex-wrap items-center gap-3">
          <SkeletonTitle wide />
          <Skeleton className="h-6 w-24" />
        </div>
        <Skeleton className="h-3 w-56" />
        <Skeleton className="h-4 w-44" />
      </div>
      <SkeletonDetailSection rows={3} title={false} />
      <div className="grid gap-4">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-16 w-full border border-border" />
        <Skeleton className="h-16 w-full border border-border" />
        <Skeleton className="h-24 w-full border border-border" />
      </div>
    </SkeletonBusy>
  );
}
