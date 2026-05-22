import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Required for Docker multi-stage build — produces a minimal self-contained server
  output: "standalone",
};

export default nextConfig;
