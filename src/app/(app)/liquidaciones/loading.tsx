import { SkeletonPageFrame, SkeletonTitle } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function LiquidacionesLoading() {
  return (
    <SkeletonPageFrame label="Liquidaciones">
      <div className="grid gap-4">
        <SkeletonTitle wide />
        <Skeleton className="h-10 w-64 max-w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    </SkeletonPageFrame>
  );
}
