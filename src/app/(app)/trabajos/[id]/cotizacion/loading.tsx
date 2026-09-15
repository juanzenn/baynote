import {
  SkeletonBusy,
  SkeletonDetailSection,
  SkeletonTitle,
} from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";

export default function TrabajoQuoteLoading() {
  return (
    <SkeletonBusy className="page-frame" label={copy.common.loading}>
      <div className="mx-auto grid w-full max-w-2xl gap-6">
        <div className="grid gap-2 border-b border-border pb-4">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-3 w-24" />
          <SkeletonTitle wide />
          <Skeleton className="h-4 w-44" />
        </div>
        <SkeletonDetailSection rows={3} title={false} />
        <div className="grid gap-3">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-16 w-full border border-border" />
          <Skeleton className="h-24 w-full border border-border" />
        </div>
      </div>
    </SkeletonBusy>
  );
}
