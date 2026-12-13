import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page reads live sandbox state, so keep the classic fully dynamic model.
  cacheComponents: false,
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
