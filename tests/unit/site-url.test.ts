import { afterEach, describe, expect, it } from "vitest";

import { siteOrigin } from "@/lib/site-url";

const ENV_KEYS = [
  "NEXT_PUBLIC_SITE_URL",
  "VERCEL_PROJECT_PRODUCTION_URL",
  "VERCEL_URL",
] as const;

describe("siteOrigin", () => {
  const previous = new Map<string, string | undefined>();

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (previous.has(key)) {
        const value = previous.get(key);
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
        previous.delete(key);
      }
    }
  });

  function setEnv(key: (typeof ENV_KEYS)[number], value: string | undefined) {
    if (!previous.has(key)) {
      previous.set(key, process.env[key]);
    }
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  function clearAll() {
    for (const key of ENV_KEYS) {
      setEnv(key, undefined);
    }
  }

  it("prefers NEXT_PUBLIC_SITE_URL", () => {
    clearAll();
    setEnv("NEXT_PUBLIC_SITE_URL", "https://baynote.example");
    setEnv("VERCEL_PROJECT_PRODUCTION_URL", "prod.vercel.app");
    setEnv("VERCEL_URL", "preview.vercel.app");
    expect(siteOrigin().origin).toBe("https://baynote.example");
  });

  it("falls back to Vercel production URL", () => {
    clearAll();
    setEnv("VERCEL_PROJECT_PRODUCTION_URL", "baynote.vercel.app");
    expect(siteOrigin().origin).toBe("https://baynote.vercel.app");
  });

  it("falls back to localhost when no host env is set", () => {
    clearAll();
    expect(siteOrigin().origin).toBe("http://localhost:3000");
  });
});
