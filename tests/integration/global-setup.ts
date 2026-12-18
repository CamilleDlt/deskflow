// Exécuté une fois avant tous les tests d'intégration :
// crée la base de test si besoin, puis applique les migrations Drizzle.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, Pool } from "pg";

export default async function setup() {
  const url = new URL(
    process.env.TEST_DATABASE_URL ?? "postgres://deskflow:deskflow@localhost:15432/deskflow_test",
  );
  const database = url.pathname.slice(1);

  // Connexion à la base « postgres » pour créer la base de test.
  const admin = new Client({ connectionString: new URL("/postgres", url).toString() });
  await admin.connect();
  const exists = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [database]);
  if (exists.rowCount === 0) await admin.query(`CREATE DATABASE "${database}"`);
  await admin.end();

  const pool = new Pool({ connectionString: url.toString() });
  await migrate(drizzle({ client: pool }), { migrationsFolder: "./drizzle" });
  await pool.end();
}
