import { describe, expect, it } from "vitest";

import { routes, workFromListParam } from "@/lib/routes";

describe("routes.work from-list query", () => {
  it("omits the query by default", () => {
    expect(routes.work("abc")).toBe("/trabajos/abc");
    expect(routes.workEdit("abc")).toBe("/trabajos/abc/editar");
  });

  it("adds ?from=list when navigating from the trabajos list", () => {
    expect(routes.work("abc", { from: workFromListParam })).toBe(
      "/trabajos/abc?from=list",
    );
    expect(routes.workEdit("abc", { from: "list" })).toBe(
      "/trabajos/abc/editar?from=list",
    );
  });
});
