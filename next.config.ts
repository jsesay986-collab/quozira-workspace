import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [
      {
        source: "/embed/chat",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors https://www.quozira.com https://quozira.com" },
          { key: "X-Frame-Options", value: "ALLOW-FROM https://www.quozira.com" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
