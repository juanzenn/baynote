import {
  SkeletonPageFrame,
  SkeletonSectionLabel,
  SkeletonTitle,
  SkeletonAction,
  SkeletonListRows,
} from "@/components/skeletons";

export default function ProveedoresLoading() {
  return (
    <SkeletonPageFrame>
      <div className="grid gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-2">
            <SkeletonSectionLabel />
            <SkeletonTitle />
          </div>
          <SkeletonAction />
        </div>
        <SkeletonListRows rows={4} />
      </div>
    </SkeletonPageFrame>
  );
}
