import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";

export type ShellNavLink = {
  kind: "link";
  id: string;
  href: string;
  label: string;
};

export type ShellNavSection = {
  kind: "section";
  id: string;
  label: string;
  items: ShellNavLink[];
};

export type ShellNavEntry = ShellNavLink | ShellNavSection;

/**
 * App shell IA: leaf links plus named sections.
 * Sections (e.g. Finanzas) open a mobile drawer of multiple destinations so
 * the bottom bar stays stable as economics modules grow (#140–#142).
 */
export function buildShellNav(isOwner: boolean): ShellNavEntry[] {
  const entries: ShellNavEntry[] = [
    {
      kind: "link",
      id: "home",
      href: routes.home,
      label: copy.nav.home,
    },
    {
      kind: "link",
      id: "customers",
      href: routes.customers,
      label: copy.nav.customers,
    },
    {
      kind: "link",
      id: "vehicles",
      href: routes.vehicles,
      label: copy.nav.vehicles,
    },
    {
      kind: "link",
      id: "jobs",
      href: routes.works,
      label: copy.nav.jobs,
    },
  ];

  if (isOwner) {
    entries.push({
      kind: "section",
      id: "finances",
      label: copy.nav.finances,
      items: [
        {
          kind: "link",
          id: "liquidations",
          href: routes.liquidations,
          label: copy.nav.liquidations,
        },
      ],
    });
  }

  entries.push({
    kind: "link",
    id: "settings",
    href: routes.settings,
    label: copy.nav.settings,
  });

  return entries;
}

/** Flat list for the desktop top bar (sections expand to their links). */
export function flattenShellNav(entries: ShellNavEntry[]): ShellNavLink[] {
  return entries.flatMap((entry) =>
    entry.kind === "link" ? [entry] : entry.items,
  );
}

export function isNavHrefActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isSectionActive(pathname: string, section: ShellNavSection) {
  return section.items.some((item) => isNavHrefActive(pathname, item.href));
}
