import { createHash, randomBytes } from "node:crypto";

/** SHA-256 hex digest of a raw invite token (matches Postgres digest(..., 'sha256')). */
export function hashInviteToken(rawToken: string) {
  return createHash("sha256")
    .update(rawToken.trim(), "utf8")
    .digest("hex")
    .toLowerCase();
}

/** URL-safe raw invite token (unguessable). */
export function generateInviteToken() {
  return randomBytes(32).toString("base64url");
}

export const INVITE_TTL_DAYS = 7;
