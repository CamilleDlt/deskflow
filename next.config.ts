import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    rules: {
      // Fait passer chaque fichier CSS par Tailwind (v4) : sans cette règle,
      // @import "tailwindcss", @theme et les classes utilitaires sont ignorés.
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
