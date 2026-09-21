"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  type SettingsSectionId,
  settingsSectionsForRole,
} from "@/lib/settings-sections";
import { cn } from "@/lib/utils";

const sectionLabels: Record<SettingsSectionId, string> = {
  taller: copy.settings.sections.taller,
  pagos: copy.settings.sections.pagos,
  equipo: copy.settings.sections.equipo,
  cuenta: copy.settings.sections.cuenta,
};

export function SettingsNav({ isOwner }: { isOwner: boolean }) {
  const pathname = usePathname();
  const sections = settingsSectionsForRole(isOwner);

  return (
    <nav
      aria-label={copy.settings.navLabel}
      className="border border-border md:self-start"
    >
      <ul className="flex gap-0 overflow-x-auto md:flex-col md:overflow-visible">
        {sections.map((id, index) => {
          const href = routes.settingsSection(id);
          const active =
            pathname === href || pathname.startsWith(`${href}/`);
          const number = String(index + 1).padStart(2, "0");

          return (
            <li key={id} className="min-w-0 shrink-0 md:w-full">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-baseline gap-2 border-border px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors md:border-b md:last:border-b-0",
                  "border-r md:border-r-0",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-muted",
                )}
              >
                <span
                  className={cn(
                    "stat-value text-lg",
                    active ? "text-primary-foreground" : "text-muted-foreground",
                  )}
                >
                  {number}
                </span>
                <span className="whitespace-nowrap">{sectionLabels[id]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
