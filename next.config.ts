import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The page reads data/*.csv and sql/**/*.sql at build time; ship them with the
  // server bundle too in case the page is ever re-rendered on the server.
  outputFileTracingIncludes: {
    "/*": ["./data/**/*", "./sql/**/*"],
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
