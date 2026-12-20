// Jetons d'accès API (table api_tokens), gérés depuis l'écran « Mon profil ».
// Un outil les envoie dans « Authorization: Bearer dfk_… » et agit avec les
// droits de leur propriétaire, au plus selon la portée (lecture ou écriture).
//
// Même principe que les sessions : la base ne garde que l'id et le SHA-256 du
// secret. Le jeton complet n'est donc affiché qu'une fois, à sa création.
import { and, count, desc, eq, isNull, lt, or } from "drizzle-orm";
import { db } from "../../db";
import { apiTokens, users } from "../../db/schema";
import type { ApiTokenScope } from "../../domain/api-token-scopes";
import { MAX_API_TOKENS, type NewApiTokenInput } from "../../domain/profile-input";
import type { CurrentUser } from "./session";
import { API_TOKEN_PREFIX, apiTokenPreview, generateToken, hashSecret, parseApiToken, verifySecret } from "./token";

export type ApiTokenInfo = {
  id: string;
  name: string;
  scope: ApiTokenScope;
  preview: string;
  createdAt: Date;
  lastUsedAt: Date | null;
};

const columns = {
  id: apiTokens.id,
  name: apiTokens.name,
  scope: apiTokens.scope,
  createdAt: apiTokens.createdAt,
  lastUsedAt: apiTokens.lastUsedAt,
};

export async function listApiTokens(userId: number): Promise<ApiTokenInfo[]> {
  const rows = await db
    .select(columns)
    .from(apiTokens)
    .where(eq(apiTokens.userId, userId))
    .orderBy(desc(apiTokens.createdAt));
  return rows.map((row) => ({ ...row, preview: apiTokenPreview(row.id) }));
}

// Renvoie le jeton complet (visible cette seule fois), ou null si
// l'utilisateur a déjà atteint le nombre maximal de jetons.
export async function createApiToken(
  userId: number,
  input: NewApiTokenInput,
): Promise<{ token: string; info: ApiTokenInfo } | null> {
  const [{ owned }] = await db.select({ owned: count() }).from(apiTokens).where(eq(apiTokens.userId, userId));
  if (owned >= MAX_API_TOKENS) return null;

  const { id, secret, token } = generateToken();
  const [row] = await db
    .insert(apiTokens)
    .values({ id, userId, name: input.name, scope: input.scope, secretHash: hashSecret(secret) })
    .returning(columns);
  return { token: `${API_TOKEN_PREFIX}${token}`, info: { ...row, preview: apiTokenPreview(id) } };
}

// Révoque un jeton : il est refusé dès la requête suivante. false si le jeton
// n'existe pas ou appartient à quelqu'un d'autre.
export async function revokeApiToken(userId: number, id: string): Promise<boolean> {
  const deleted = await db
    .delete(apiTokens)
    .where(and(eq(apiTokens.id, id), eq(apiTokens.userId, userId)))
    .returning({ id: apiTokens.id });
  return deleted.length > 0;
}

// « Dernière utilisation » est précise à la minute : inutile d'écrire en base
// à chaque requête d'un outil qui en envoie des dizaines.
const LAST_USED_PRECISION_MS = 60_000;

export async function verifyApiToken(
  token: string,
  now = new Date(),
): Promise<{ scope: ApiTokenScope; user: CurrentUser } | null> {
  const parsed = parseApiToken(token);
  if (!parsed) return null;

  const [row] = await db
    .select({
      scope: apiTokens.scope,
      secretHash: apiTokens.secretHash,
      active: users.active,
      user: { id: users.id, name: users.name, email: users.email, role: users.role },
    })
    .from(apiTokens)
    .innerJoin(users, eq(apiTokens.userId, users.id))
    .where(eq(apiTokens.id, parsed.id))
    .limit(1);
  if (!row || !verifySecret(parsed.secret, row.secretHash) || !row.active) return null;

  await db
    .update(apiTokens)
    .set({ lastUsedAt: now })
    .where(
      and(
        eq(apiTokens.id, parsed.id),
        or(isNull(apiTokens.lastUsedAt), lt(apiTokens.lastUsedAt, new Date(now.getTime() - LAST_USED_PRECISION_MS))),
      ),
    );
  return { scope: row.scope, user: row.user };
}
