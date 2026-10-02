import {
  SkeletonPageFrame,
  SkeletonSectionLabel,
  SkeletonTitle,
  SkeletonListRows,
} from "@/components/skeletons";

export default function ProveedoresPagarLoading() {
  return (
    <SkeletonPageFrame>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <SkeletonSectionLabel />
          <SkeletonTitle />
        </div>
        <SkeletonListRows rows={4} />
      </div>
    </SkeletonPageFrame>
  );
}
