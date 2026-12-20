// Outils communs aux tests d'intégration.
import { solveChallenge, type Challenge } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, slaPolicies, users } from "@/db/schema";
import type { Role } from "@/domain/roles";
import { createCaptchaChallengeResponse } from "@/lib/auth/captcha";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";

export const ORIGIN = "http://deskflow.test";

export const ACCOUNTS = {
  admin: { name: "Admin", email: "admin@app-deskflow.fr", role: "ADMIN" },
  agent: { name: "Technicien", email: "technicien@app-deskflow.fr", role: "AGENT" },
  employee: { name: "Client 1", email: "client1@app-deskflow.fr", role: "EMPLOYEE" },
  other: { name: "Client 2", email: "client2@app-deskflow.fr", role: "EMPLOYEE" },
  inactive: { name: "Ancien", email: "ancien@app-deskflow.fr", role: "EMPLOYEE" },
} as const satisfies Record<string, { name: string; email: string; role: Role }>;

export const passwordOf = (email: string) => `MDP${email}`;

// Mêmes délais que le seed (minutes).
export const SLA = {
  CRITIQUE: { takeMinutes: 15, resolveMinutes: 240 },
  HAUTE: { takeMinutes: 60, resolveMinutes: 480 },
  NORMALE: { takeMinutes: 240, resolveMinutes: 2880 },
  BASSE: { takeMinutes: 480, resolveMinutes: 7200 },
} as const;

// Vide les tables puis recrée les comptes de test (« ancien » est désactivé),
// les 4 catégories (ids 1 à 4) et les politiques SLA.
let hashes: Map<string, string> | null = null;
export async function resetDatabase(): Promise<void> {
  await db.execute(
    sql`TRUNCATE users, sessions, login_attempts, categories, sla_policies, tickets, comments, ticket_history RESTART IDENTITY CASCADE`,
  );
  await db.insert(categories).values(["Matériel", "Logiciel", "Accès", "Réseau"].map((name) => ({ name })));
  await db.insert(slaPolicies).values(
    Object.entries(SLA).map(([priority, delays]) => ({ priority: priority as keyof typeof SLA, ...delays })),
  );
  if (!hashes) {
    hashes = new Map();
    for (const account of Object.values(ACCOUNTS)) {
      hashes.set(account.email, await hashPassword(passwordOf(account.email)));
    }
  }
  await db.insert(users).values(
    Object.values(ACCOUNTS).map((account) => ({
      ...account,
      passwordHash: hashes!.get(account.email)!,
      active: account !== ACCOUNTS.inactive,
    })),
  );
}

// Joue le rôle du widget ALTCHA : demande un défi, le résout, encode la solution.
export async function solveCaptcha(): Promise<string> {
  const response = await createCaptchaChallengeResponse(new Request(`${ORIGIN}/api/auth/challenge`));
  const challenge = (await response.json()) as Challenge;
  const solution = await solveChallenge({ challenge, deriveKey });
  if (!solution) throw new Error("défi non résolu");
  return Buffer.from(JSON.stringify({ challenge, solution })).toString("base64");
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  cookie?: string | null;
  token?: string;
  ip?: string;
  origin?: string | null;
};

// Construit une requête comme le ferait le navigateur derrière Caddy.
export function makeRequest(path: string, options: RequestOptions = {}): Request {
  const headers = new Headers({ host: new URL(ORIGIN).host });
  if (options.origin !== null) headers.set("origin", options.origin ?? ORIGIN);
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.token !== undefined) headers.set("authorization", `Bearer ${options.token}`);
  if (options.ip) headers.set("x-forwarded-for", options.ip);
  if (options.body !== undefined) headers.set("content-type", "application/json");
  return new Request(`${ORIGIN}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

// Extrait « session_token=… » de l'en-tête Set-Cookie d'une réponse.
export function sessionCookieFrom(response: Response): string | null {
  const setCookie = response.headers.get("set-cookie");
  const pair = setCookie?.split(";")[0];
  return pair && pair !== "session_token=" ? pair : null;
}

// Ouvre une session directement en base et renvoie l'en-tête Cookie
// (la connexion elle-même est testée dans auth.test.ts).
export async function sessionCookie(email: string): Promise<string> {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  const { token } = await createSession(user.id);
  return `session_token=${token}`;
}
