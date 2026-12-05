import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const configDir = path.dirname(fileURLToPath(import.meta.url));
const backendUrl = process.env.BACKEND_API_URL ?? "http://localhost:3000";

const nextConfig: NextConfig = {
  turbopack: {
    root: configDir,
  },
  async rewrites() {
    // On Vercel, top-level vercel.json rewrites /api/(.*) to the "app" service.
    // Locally (without Vercel), forward /api/* to the root backend server.
    if (process.env.VERCEL) {
      return [];
    }
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
