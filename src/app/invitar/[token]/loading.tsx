import { SkeletonBusy, SkeletonFormField, SkeletonTitle } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";

export default function InviteLoading() {
  return (
    <SkeletonBusy
      className="flex min-h-dvh flex-1 items-center justify-center px-4 py-10"
      label={copy.invite.loading}
    >
      <div className="grid w-full max-w-lg gap-6">
        <div className="flex justify-center">
          <Skeleton className="h-8 w-36" />
        </div>
        <div className="grid gap-4 border border-border p-6">
          <SkeletonTitle wide className="h-8" />
          <Skeleton className="h-4 w-48" />
          <SkeletonFormField />
          <SkeletonFormField />
          <SkeletonFormField />
          <SkeletonFormField />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    </SkeletonBusy>
  );
}
