// Jetons aléatoires « <id>.<secret> », utilisés pour les sessions et, avec le
// préfixe « dfk_ », pour les jetons API. Code pur, sans base de données.
//
// - id     : sert à retrouver la ligne en base (stocké tel quel) ;
// - secret : prouve la possession du jeton (seul son SHA-256 est stocké).
// Une fuite de la base ne donne donc aucun jeton utilisable.
import { createHash, timingSafeEqual } from "node:crypto";

// Alphabet sans caractères ambigus (pas de 0/o, 1/l), lisible et sûr dans
// un cookie ou une URL. 32 symboles = 5 bits d'aléa par caractère.
const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

// 24 octets aléatoires → 24 caractères → 120 bits d'entropie par partie.
export function generateSecureRandomString(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let result = "";
  for (const byte of bytes) {
    // byte >> 3 garde les 5 bits de poids fort : un index de 0 à 31.
    result += ALPHABET[byte >> 3];
  }
  return result;
}

export type GeneratedToken = { id: string; secret: string; token: string };

export function generateToken(): GeneratedToken {
  const id = generateSecureRandomString();
  const secret = generateSecureRandomString();
  return { id, secret, token: `${id}.${secret}` };
}

// Découpe « <id>.<secret> » ; null si le format est invalide.
export function parseToken(token: string): { id: string; secret: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [id, secret] = parts;
  if (!id || !secret) return null;
  return { id, secret };
}

// Jeton API : « dfk_<id>.<secret> ». Le préfixe permet de reconnaître un jeton
// DeskFlow oublié dans un fichier ou un dépôt Git.
export const API_TOKEN_PREFIX = "dfk_";

export function parseApiToken(token: string): { id: string; secret: string } | null {
  return token.startsWith(API_TOKEN_PREFIX) ? parseToken(token.slice(API_TOKEN_PREFIX.length)) : null;
}

// Début du jeton, affiché dans la liste pour le reconnaître. Il vient de l'id,
// qui n'est pas secret ; la fin du jeton, elle, n'est pas connue du serveur.
export function apiTokenPreview(id: string): string {
  return `${API_TOKEN_PREFIX}${id.slice(0, 4)}••••`;
}

// SHA-256 en hexadécimal. Suffisant ici (contrairement aux mots de passe) :
// le secret a 120 bits d'aléa, impossible à deviner par force brute.
export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

// Compare le hash du secret reçu au hash stocké, en temps constant :
// la durée de comparaison ne révèle pas combien de caractères sont justes.
export function verifySecret(secret: string, storedHash: string): boolean {
  const actual = Buffer.from(hashSecret(secret), "hex");
  const expected = Buffer.from(storedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
