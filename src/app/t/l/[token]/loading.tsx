import { SkeletonBusy, SkeletonListRows, SkeletonTitle } from "@/components/skeletons";

export default function PublicLiquidationLoading() {
  return (
    <SkeletonBusy className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-8">
      <SkeletonTitle />
      <SkeletonListRows rows={3} />
    </SkeletonBusy>
  );
}
