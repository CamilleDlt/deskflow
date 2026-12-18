// Tests d'intégration (npm run test:integration) : appellent les vraies routes
// API sur une vraie base PostgreSQL, distincte de la base de développement.
// Local : base « deskflow_test » du conteneur de dev (créée automatiquement).
// CI    : service PostgreSQL de GitHub Actions, via TEST_DATABASE_URL.
import path from "node:path";
import { defineConfig } from "vitest/config";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://deskflow:deskflow@localhost:15432/deskflow_test";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["tests/integration/**/*.test.ts"],
    globalSetup: ["tests/integration/global-setup.ts"],
    env: { DATABASE_URL: TEST_DATABASE_URL, NODE_ENV: "test" },
    // Les fichiers partagent la base : on les exécute l'un après l'autre.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
