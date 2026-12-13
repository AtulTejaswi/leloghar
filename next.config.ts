import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tailwind 4 runs as a Turbopack loader: the CSS file is compiled at build time.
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
