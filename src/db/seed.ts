// Remplit une base vide avec les données de départ de DeskFlow :
// catégories, politiques SLA et comptes de démonstration.
//
// Lancement : npm run db:seed
// Rejouable sans risque : chaque insertion ignore les lignes déjà présentes
// (ON CONFLICT DO NOTHING), rien n'est dupliqué ni écrasé.
import type { Priority } from "../domain/priorities";
import type { Role } from "../domain/roles";
import { hashPassword } from "../lib/auth/password";
import { db } from "./index";
import { categories, slaPolicies, users } from "./schema";

const CATEGORIES = [
  { name: "Matériel", description: "Poste, écran, imprimante, périphériques" },
  { name: "Logiciel", description: "Applications, licences, messagerie" },
  { name: "Accès", description: "Comptes, droits, badges, dossiers partagés" },
  { name: "Réseau", description: "Wi-Fi, VPN, connexion internet" },
];

// Délais en minutes : prise en charge / résolution (heures pleines).
const HOUR = 60;
const DAY = 24 * HOUR;
const SLA_POLICIES: { priority: Priority; takeMinutes: number; resolveMinutes: number }[] = [
  { priority: "CRITIQUE", takeMinutes: 15, resolveMinutes: 4 * HOUR },
  { priority: "HAUTE", takeMinutes: 1 * HOUR, resolveMinutes: 8 * HOUR },
  { priority: "NORMALE", takeMinutes: 4 * HOUR, resolveMinutes: 2 * DAY },
  { priority: "BASSE", takeMinutes: 8 * HOUR, resolveMinutes: 5 * DAY },
];

// Comptes de démonstration. Ces adresses ne reçoivent aucun email.
const DEMO_USERS: { name: string; email: string; role: Role }[] = [
  { name: "Admin", email: "admin@app-deskflow.fr", role: "ADMIN" },
  { name: "Technicien", email: "technicien@app-deskflow.fr", role: "AGENT" },
  { name: "Client 1", email: "client1@app-deskflow.fr", role: "EMPLOYEE" },
  { name: "Client 2", email: "client2@app-deskflow.fr", role: "EMPLOYEE" },
  { name: "Client 3", email: "client3@app-deskflow.fr", role: "EMPLOYEE" },
];

// Mot de passe des comptes de démo.
// - En développement : « MDP » suivi de l'email, volontairement prévisible.
// - En production : SEED_PASSWORD, lu dans /opt/deskflow/.env sur le VPS
//   (jamais dans Git). Le seed refuse de tourner sans lui, pour qu'aucun
//   compte de prod n'ait un mot de passe déductible du code.
export function demoPassword(email: string): string {
  if (process.env.NODE_ENV === "production") {
    const password = process.env.SEED_PASSWORD;
    if (!password) {
      throw new Error("SEED_PASSWORD est obligatoire en production");
    }
    return password;
  }
  return `MDP${email}`;
}

async function seed() {
  // Hash calculés en premier : sans SEED_PASSWORD en prod, on échoue
  // avant d'avoir écrit quoi que ce soit en base.
  const usersWithHash = await Promise.all(
    DEMO_USERS.map(async (user) => ({
      ...user,
      passwordHash: await hashPassword(demoPassword(user.email)),
    })),
  );

  const insertedCategories = await db
    .insert(categories)
    .values(CATEGORIES)
    .onConflictDoNothing()
    .returning({ id: categories.id });
  console.log(`Catégories : ${insertedCategories.length} ajoutée(s)`);

  const insertedPolicies = await db
    .insert(slaPolicies)
    .values(SLA_POLICIES)
    .onConflictDoNothing()
    .returning({ priority: slaPolicies.priority });
  console.log(`Politiques SLA : ${insertedPolicies.length} ajoutée(s)`);

  const insertedUsers = await db
    .insert(users)
    .values(usersWithHash)
    .onConflictDoNothing()
    .returning({ email: users.email });
  console.log(`Utilisateurs : ${insertedUsers.length} ajouté(s)`);
}

seed()
  .then(() => console.log("Seed terminé"))
  .catch((error) => {
    console.error("Échec du seed :", error);
    process.exitCode = 1;
  })
  .finally(() => db.$client.end());
