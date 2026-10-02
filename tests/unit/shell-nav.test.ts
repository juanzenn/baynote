import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  buildShellNav,
  desktopShellNav,
  flattenShellNav,
  isNavHrefActive,
  isSectionActive,
  mobileMenuEntries,
  mobilePrimaryLinks,
} from "@/lib/shell-nav";

describe("buildShellNav", () => {
  it("gives members a Resumen Financiero leaf (no Finanzas section)", () => {
    const entries = buildShellNav(false);
    expect(entries.every((entry) => entry.kind === "link")).toBe(true);
    const resumen = entries.find((entry) => entry.id === "resumen");
    expect(resumen).toEqual({
      kind: "link",
      id: "resumen",
      href: routes.resumen,
      label: copy.nav.resumenMember,
    });
    expect(flattenShellNav(entries).map((item) => item.href)).toEqual([
      routes.home,
      routes.customers,
      routes.vehicles,
      routes.works,
      routes.resumen,
      routes.settings,
    ]);
  });

  it("orders owner Finanzas: Resumen, Caja, Liquidaciones, Proveedores, Utilidad, Cuentas", () => {
    const entries = buildShellNav(true);
    const finances = entries.find((entry) => entry.id === "finances");
    expect(finances?.kind).toBe("section");
    if (finances?.kind !== "section") return;

    expect(finances.label).toBe(copy.nav.finances);
    expect(finances.items).toEqual([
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
      {
        kind: "link",
        id: "utilidad",
        href: routes.utilidad,
        label: copy.nav.utilidad,
      },
      {
        kind: "link",
        id: "cuentas",
        href: routes.cuentas,
        label: copy.nav.cuentas,
      },
    ]);

    expect(flattenShellNav(entries).map((item) => item.href)).toEqual([
      routes.home,
      routes.customers,
      routes.vehicles,
      routes.works,
      routes.resumen,
      routes.caja,
      routes.liquidations,
      routes.providers,
      routes.utilidad,
      routes.cuentas,
      routes.settings,
    ]);
  });
});

describe("desktopShellNav", () => {
  it("keeps Finanzas as a section for the desktop mega menu (does not flatten)", () => {
    const desktop = desktopShellNav(buildShellNav(true));
    expect(desktop.map((entry) => entry.id)).toEqual([
      "home",
      "customers",
      "vehicles",
      "jobs",
      "finances",
      "settings",
    ]);
    const finances = desktop.find((entry) => entry.id === "finances");
    expect(finances?.kind).toBe("section");
  });
});

describe("mobile bar vs Más menu", () => {
  it("keeps three core tabs on the bar", () => {
    const primary = mobilePrimaryLinks(buildShellNav(true));
    expect(primary.map((item) => item.id)).toEqual([
      "home",
      "customers",
      "jobs",
    ]);
  });

  it("puts Vehículos, Finanzas, and Ajustes in Más for owners", () => {
    const menu = mobileMenuEntries(buildShellNav(true));
    expect(menu.map((entry) => entry.id)).toEqual([
      "vehicles",
      "finances",
      "settings",
    ]);
  });

  it("puts Vehículos, Resumen Financiero, and Ajustes in Más for members (no Finanzas)", () => {
    const menu = mobileMenuEntries(buildShellNav(false));
    expect(menu.map((entry) => entry.id)).toEqual([
      "vehicles",
      "resumen",
      "settings",
    ]);
    const resumen = menu.find((entry) => entry.id === "resumen");
    expect(resumen?.kind === "link" && resumen.label).toBe(
      copy.nav.resumenMember,
    );
  });
});

describe("nav active helpers", () => {
  it("matches exact and nested paths", () => {
    expect(isNavHrefActive("/liquidaciones", routes.liquidations)).toBe(true);
    expect(isNavHrefActive("/liquidaciones/abc", routes.liquidations)).toBe(
      true,
    );
    expect(isNavHrefActive("/inicio", routes.liquidations)).toBe(false);
  });

  it("marks a section active when any child matches", () => {
    const finances = buildShellNav(true).find(
      (entry) => entry.id === "finances",
    );
    expect(finances?.kind).toBe("section");
    if (finances?.kind !== "section") return;

    expect(isSectionActive("/liquidaciones/nueva", finances)).toBe(true);
    expect(isSectionActive("/caja", finances)).toBe(true);
    expect(isSectionActive("/cuentas", finances)).toBe(true);
    expect(isSectionActive("/proveedores/nuevo", finances)).toBe(true);
    expect(isSectionActive("/utilidad", finances)).toBe(true);
    expect(isSectionActive("/resumen", finances)).toBe(true);
    expect(isSectionActive("/inicio", finances)).toBe(false);
  });
});
