import { copy } from "@/lib/copy";

export function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="page-frame">
      <h1 className="font-display text-3xl tracking-[0.04em]">{title}</h1>
      <p className="mt-2 text-muted-foreground">{copy.placeholders.comingSoon}</p>
      <div className="mt-2 rounded-md border border-border bg-card p-6">
        <p>{description}</p>
      </div>
    </div>
  );
}
