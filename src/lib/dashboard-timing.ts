import "server-only";

/**
 * Dev-facing timings for dashboard Supabase work.
 * Runs inside `unstable_cache` callbacks → logs on cache **miss** only.
 * Local `next dev` Data Cache is not production; use these numbers to find
 * slow queries, not to prove tag hit rates on Vercel.
 */
export async function timeDashboardQuery<T>(
  label: string,
  run: () => Promise<T>,
): Promise<T> {
  const start = performance.now();
  try {
    return await run();
  } finally {
    const ms = performance.now() - start;
    if (process.env.NODE_ENV === "development") {
      console.info(
        `[dashboard] ${label} ${ms.toFixed(1)}ms (cache miss)`,
      );
    }
  }
}
