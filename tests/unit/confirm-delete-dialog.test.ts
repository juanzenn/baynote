import { describe, expect, it } from "vitest";

import { canCloseConfirmDialog } from "@/lib/confirm-dialog";
import { copy } from "@/lib/copy";

describe("confirm delete dialog", () => {
  it("blocks dismiss while a delete is in flight", () => {
    expect(canCloseConfirmDialog(true)).toBe(false);
    expect(canCloseConfirmDialog(false)).toBe(true);
  });

  it("uses the shared Spanish loading copy on the confirm action", () => {
    expect(copy.common.loading).toBe("Cargando…");
  });
});
