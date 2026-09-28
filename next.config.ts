import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  allowedDevOrigins: ["192.168.68.55", "127.0.0.1", "localhost"],
  cacheComponents: true,
  experimental: {
    // Default Server Action body limit is 1MB. The client pipeline caps photos
    // at 2MB; iPhone HEIC→JPEG often lands in the 1–2MB range. Next then throws
    // "Body exceeded 1 MB limit" *before* the action runs. That uncaught error
    // hits `error.tsx` ("Algo salió mal") and replaces the whole vehicle/job
    // form. 4mb fits one processed photo + multipart overhead and stays under
    // Vercel's ~4.5MB request cap. Clients also upload one file per action.
    serverActions: {
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;
