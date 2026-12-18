// Tests unitaires (npm test) : rapides, sans base de données.
// Les tests d'intégration ont leur propre configuration : vitest.integration.config.mts.
import path from "node:path";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    exclude: [...configDefaults.exclude, "tests/integration/**"],
  },
});
