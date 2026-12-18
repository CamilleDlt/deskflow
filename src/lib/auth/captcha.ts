// Captcha ALTCHA (open source, auto-hébergé, aucun service tiers).
//
// Principe (preuve de travail) :
// 1. le navigateur demande un défi : GET /api/auth/challenge ;
// 2. il cherche par calcul le nombre qui résout le défi (~1 s, invisible pour
//    un humain, coûteux pour un robot qui multiplie les tentatives) ;
// 3. il envoie la solution avec le formulaire de connexion ;
// 4. le serveur vérifie la signature HMAC du défi, son expiration, la solution,
//    et qu'elle n'a pas déjà servi (anti-rejeu).
import { create, CappedMap, deriveHmacKeySecret, randomInt } from "altcha-lib/frameworks/nextjs";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";

// Difficulté : COST itérations PBKDF2 par essai, et la solution se trouve
// entre 1 000 et 3 000 essais. Mesuré : 0,3 à 1 s sur un fil de PC récent
// (l'exemple de la doc, 5 000 / 5 000-10 000, prenait 15 s : trop lent sur
// téléphone). Le widget répartit le calcul sur plusieurs fils.
const ALGORITHM = "PBKDF2/SHA-256";
const COST = 1_000;
const MIN_COUNTER = 1_000;
const MAX_COUNTER = 3_000;
const CHALLENGE_TTL_MS = 5 * 60 * 1000;

// Secret de signature des défis. Obligatoire en production (variable
// ALTCHA_HMAC_SECRET du .env du VPS) ; valeur fixe en développement.
function hmacSecret(): string {
  const secret = process.env.ALTCHA_HMAC_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("ALTCHA_HMAC_SECRET est obligatoire en production");
  }
  return "deskflow-dev-altcha-secret";
}

// Solutions déjà acceptées (anti-rejeu). En mémoire : suffisant tant que
// l'application tourne en une seule instance. Taille bornée ; un défi expire
// de toute façon au bout de 5 minutes.
const usedChallenges = new CappedMap<string, boolean>({ maxSize: 10_000 });

// Construit l'objet ALTCHA à la première utilisation (la dérivation du
// second secret est asynchrone).
let altchaPromise: Promise<ReturnType<typeof create>> | null = null;

function getAltcha() {
  altchaPromise ??= (async () => {
    const secret = hmacSecret();
    return create({
      deriveKey,
      hmacSignatureSecret: secret,
      hmacKeySignatureSecret: await deriveHmacKeySecret(secret),
      store: usedChallenges,
      createChallengeParameters: () => ({
        algorithm: ALGORITHM,
        cost: COST,
        counter: randomInt(MIN_COUNTER, MAX_COUNTER),
        expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
      }),
    });
  })();
  return altchaPromise;
}

// Réponse de GET /api/auth/challenge : un défi signé, jamais mis en cache.
export async function createCaptchaChallengeResponse(request: Request): Promise<Response> {
  return (await getAltcha()).challengeHandler(request);
}

// Vérifie la solution envoyée par le widget (chaîne base64 ou objet).
// Faux si absente, falsifiée, expirée, incorrecte ou déjà utilisée.
export async function verifyCaptcha(payload: unknown): Promise<boolean> {
  if (!payload || (typeof payload !== "string" && typeof payload !== "object")) {
    return false;
  }
  const secret = hmacSecret();
  const result = await (await getAltcha()).verify(
    payload as Parameters<ReturnType<typeof create>["verify"]>[0],
    deriveKey,
    secret,
    await deriveHmacKeySecret(secret),
    usedChallenges,
  );
  return result.error === null;
}
