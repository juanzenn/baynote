import { copy } from "@/lib/copy";

export function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-medium">{title}</h1>
      <p className="mt-2 text-muted-foreground">{copy.placeholders.comingSoon}</p>
      <div className="mt-6 rounded-xl border border-border bg-card p-6 shadow-sm">
        <p>{description}</p>
      </div>
    </div>
  );
}
