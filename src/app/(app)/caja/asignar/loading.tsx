import { SkeletonBusy, SkeletonPageFrame, SkeletonListRows } from "@/components/skeletons";

export default function CajaAssignLoading() {
  return (
    <SkeletonPageFrame>
      <SkeletonBusy className="page-frame grid gap-4">
        <SkeletonListRows rows={4} />
      </SkeletonBusy>
    </SkeletonPageFrame>
  );
}
