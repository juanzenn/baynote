import type { ReactNode } from "react";

/** Numbered settings band used inside an Ajustes pane. */
export function SettingsSection({
  index,
  title,
  hint,
  children,
}: {
  index: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="border border-border">
      <div className="flex items-baseline gap-3 bg-foreground px-4 py-3 text-background">
        <span className="stat-value text-2xl">{index}</span>
        <div className="grid gap-0.5">
          <h2 className="heading-section">{title}</h2>
          {hint ? (
            <p className="text-[11px] text-background/70">{hint}</p>
          ) : null}
        </div>
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}
