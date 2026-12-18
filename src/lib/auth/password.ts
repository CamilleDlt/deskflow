// Hachage des mots de passe avec Argon2id.
// Le mot de passe n'est jamais stocké : seule sa version hachée (avec un sel
// aléatoire inclus dans le résultat) va dans users.password_hash.
import { hash, verify } from "@node-rs/argon2";

// Paramètres minimaux recommandés par l'OWASP pour Argon2id :
// 19 Mio de mémoire, 2 itérations, 1 fil. Argon2id est l'algorithme par défaut.
const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  return verify(passwordHash, password);
}
