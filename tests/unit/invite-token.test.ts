import { describe, expect, it } from "vitest";

import { hashInviteToken } from "@/lib/invite-token";

describe("hashInviteToken", () => {
  it("matches a known SHA-256 hex digest (Node utf8)", () => {
    // echo -n 'test-token' | sha256sum
    expect(hashInviteToken("test-token")).toBe(
      "4c5dc9b7708905f77f5e5d16316b5dfb425e68cb326dcd55a860e90a7707031e",
    );
  });

  it("trims surrounding whitespace before hashing", () => {
    expect(hashInviteToken("  abc  ")).toBe(hashInviteToken("abc"));
  });
});
