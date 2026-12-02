import type { NextConfig } from "next";

// Único arquivo de configuração: um next.config.mjs ao lado deste faria o Next ignorá-lo
// (e, com ele, o Tailwind).
const nextConfig: NextConfig = {
  reactStrictMode: true,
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
