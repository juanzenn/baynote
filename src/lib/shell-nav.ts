import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  isManagerRole,
  isOwnerRole,
  type WorkshopRole,
} from "@/lib/workshop-roles";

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

/** Three core destinations on the mobile bottom bar (+ Más). */
export const MOBILE_PRIMARY_IDS = ["home", "customers", "jobs"] as const;

/**
 * App shell IA: leaf links plus named sections.
 * Mobile bar: Inicio · Clientes · Trabajos · Más. Vehículos, manager Finanzas
 * (Resumen → Caja → Liquidaciones → Proveedores → Utilidad → Cuentas; Utilidad
 * is owner-only per ADR 0005), and Ajustes live in the Más drawer. Members get
 * **Resumen Financiero** for self earnings (ADR 0009 / #181). Desktop: leaf links stay flat; Finanzas opens as
 * a mega menu (not flattened into the bar).
 */
export function buildShellNav(role: WorkshopRole): ShellNavEntry[] {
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

  if (isManagerRole(role)) {
    const utilidad: ShellNavLink[] = isOwnerRole(role)
      ? [
          {
            kind: "link",
            id: "utilidad",
            href: routes.utilidad,
            label: copy.nav.utilidad,
          },
        ]
      : [];
    entries.push({
      kind: "section",
      id: "finances",
      label: copy.nav.finances,
      items: [
        {
          kind: "link",
          id: "resumen",
          href: routes.resumen,
          label: copy.nav.resumen,
        },
        {
          kind: "link",
          id: "caja",
          href: routes.caja,
          label: copy.nav.caja,
        },
        {
          kind: "link",
          id: "liquidations",
          href: routes.liquidations,
          label: copy.nav.liquidations,
        },
        {
          kind: "link",
          id: "providers",
          href: routes.providers,
          label: copy.nav.providers,
        },
        ...utilidad,
        {
          kind: "link",
          id: "cuentas",
          href: routes.cuentas,
          label: copy.nav.cuentas,
        },
      ],
    });
  } else {
    entries.push({
      kind: "link",
      id: "resumen",
      href: routes.resumen,
      label: copy.nav.resumenMember,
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

/** Flat list of all leaf links (tests / callers that need every href). Desktop UI keeps sections as mega menus. */
export function flattenShellNav(entries: ShellNavEntry[]): ShellNavLink[] {
  return entries.flatMap((entry) =>
    entry.kind === "link" ? [entry] : entry.items,
  );
}

/** Desktop top-bar order: leaves stay leaves; sections stay sections (mega menu). */
export function desktopShellNav(entries: ShellNavEntry[]): ShellNavEntry[] {
  return entries;
}

export function isNavHrefActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isSectionActive(pathname: string, section: ShellNavSection) {
  return section.items.some((item) => isNavHrefActive(pathname, item.href));
}

export function mobilePrimaryLinks(entries: ShellNavEntry[]): ShellNavLink[] {
  const primary = new Set<string>(MOBILE_PRIMARY_IDS);
  return entries.filter(
    (entry): entry is ShellNavLink =>
      entry.kind === "link" && primary.has(entry.id),
  );
}

/** Sections + secondary links shown inside the mobile Más drawer. */
export function mobileMenuEntries(entries: ShellNavEntry[]): ShellNavEntry[] {
  const primary = new Set<string>(MOBILE_PRIMARY_IDS);
  return entries.filter(
    (entry) => entry.kind === "section" || !primary.has(entry.id),
  );
}

export function isMobileMenuActive(
  pathname: string,
  menuEntries: ShellNavEntry[],
) {
  return menuEntries.some((entry) =>
    entry.kind === "link"
      ? isNavHrefActive(pathname, entry.href)
      : isSectionActive(pathname, entry),
  );
}
