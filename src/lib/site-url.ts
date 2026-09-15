/**
 * Absolute origin for metadataBase (Open Graph absolute URLs).
 * Prefer an explicit public site URL; fall back to Vercel-provided hosts.
 */
export function siteOrigin(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) {
    return new URL(explicit);
  }

  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) {
    return new URL(`https://${production}`);
  }

  const preview = process.env.VERCEL_URL?.trim();
  if (preview) {
    return new URL(`https://${preview}`);
  }

  return new URL("http://localhost:3000");
}
