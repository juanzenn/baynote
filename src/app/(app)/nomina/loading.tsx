import {
  SkeletonBusy,
  SkeletonPageFrame,
  SkeletonListRows,
  SkeletonStatStrip,
} from "@/components/skeletons";

export default function MyNominaLoading() {
  return (
    <SkeletonPageFrame>
      <SkeletonBusy className="page-frame grid gap-4">
        <SkeletonStatStrip count={1} className="sm:grid-cols-1" />
        <SkeletonListRows rows={3} />
      </SkeletonBusy>
    </SkeletonPageFrame>
  );
}
