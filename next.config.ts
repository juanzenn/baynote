import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  allowedDevOrigins: ['192.168.68.55', '127.0.0.1', 'localhost'],
};

export default nextConfig;
