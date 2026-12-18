// Outils communs aux tests d'intégration.
import { solveChallenge, type Challenge } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import type { Role } from "@/domain/roles";
import { createCaptchaChallengeResponse } from "@/lib/auth/captcha";
import { hashPassword } from "@/lib/auth/password";

export const ORIGIN = "http://deskflow.test";

export const ACCOUNTS = {
  admin: { name: "Admin", email: "admin@app-deskflow.fr", role: "ADMIN" },
  agent: { name: "Technicien", email: "technicien@app-deskflow.fr", role: "AGENT" },
  employee: { name: "Client 1", email: "client1@app-deskflow.fr", role: "EMPLOYEE" },
  inactive: { name: "Ancien", email: "ancien@app-deskflow.fr", role: "EMPLOYEE" },
} as const satisfies Record<string, { name: string; email: string; role: Role }>;

export const passwordOf = (email: string) => `MDP${email}`;

// Vide les tables puis recrée les comptes de test (« ancien » est désactivé).
let hashes: Map<string, string> | null = null;
export async function resetDatabase(): Promise<void> {
  await db.execute(sql`TRUNCATE users, sessions, login_attempts RESTART IDENTITY CASCADE`);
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
  ip?: string;
  origin?: string | null;
};

// Construit une requête comme le ferait le navigateur derrière Caddy.
export function makeRequest(path: string, options: RequestOptions = {}): Request {
  const headers = new Headers({ host: new URL(ORIGIN).host });
  if (options.origin !== null) headers.set("origin", options.origin ?? ORIGIN);
  if (options.cookie) headers.set("cookie", options.cookie);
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
