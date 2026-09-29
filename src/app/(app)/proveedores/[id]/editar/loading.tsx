import {
  SkeletonPageFrame,
  SkeletonSectionLabel,
  SkeletonTitle,
  SkeletonFormFields,
} from "@/components/skeletons";

export default function EditarProveedorLoading() {
  return (
    <SkeletonPageFrame>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <SkeletonSectionLabel />
          <SkeletonTitle />
        </div>
        <SkeletonFormFields fields={5} />
      </div>
    </SkeletonPageFrame>
  );
}
