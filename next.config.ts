import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  allowedDevOrigins: ["192.168.68.55", "127.0.0.1", "localhost"],
  experimental: {
    staleTimes: {
      // Soft-nav reuse of RSC payloads (e.g. client → list → same client).
      dynamic: 180,
      static: 180,
    },
  },
};

export default nextConfig;
