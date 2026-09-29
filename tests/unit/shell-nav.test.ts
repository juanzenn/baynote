import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  buildShellNav,
  flattenShellNav,
  isNavHrefActive,
  isSectionActive,
} from "@/lib/shell-nav";

describe("buildShellNav", () => {
  it("gives members leaf links only (no Finanzas section)", () => {
    const entries = buildShellNav(false);
    expect(entries.every((entry) => entry.kind === "link")).toBe(true);
    expect(flattenShellNav(entries).map((item) => item.href)).toEqual([
      routes.home,
      routes.customers,
      routes.vehicles,
      routes.works,
      routes.settings,
    ]);
  });

  it("gives owners a Finanzas section containing Liquidaciones", () => {
    const entries = buildShellNav(true);
    const finances = entries.find((entry) => entry.id === "finances");
    expect(finances?.kind).toBe("section");
    if (finances?.kind !== "section") return;

    expect(finances.label).toBe(copy.nav.finances);
    expect(finances.items).toEqual([
      {
        kind: "link",
        id: "liquidations",
        href: routes.liquidations,
        label: copy.nav.liquidations,
      },
    ]);

    expect(flattenShellNav(entries).map((item) => item.href)).toEqual([
      routes.home,
      routes.customers,
      routes.vehicles,
      routes.works,
      routes.liquidations,
      routes.settings,
    ]);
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
    expect(isSectionActive("/inicio", finances)).toBe(false);
  });
});
