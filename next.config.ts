import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000"],
    },
  },
  images: {
    domains: ['firebasestorage.googleapis.com'],
  },
  // Fix cross-origin warnings for dev mode
  allowedDevOrigins: ["192.168.100.17:3000", "192.168.100.31:3000", "localhost:3000", "127.0.0.1:3000"],
};

export default nextConfig;
