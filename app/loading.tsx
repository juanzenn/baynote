import { copy } from "@/lib/copy";

export default function Loading() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16 text-muted-foreground">
      {copy.common.loading}
    </main>
  );
}
