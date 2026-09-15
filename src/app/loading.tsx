import { PageSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <main className="flex flex-1 flex-col px-4 py-6 sm:px-6">
      <PageSkeleton />
    </main>
  );
}
