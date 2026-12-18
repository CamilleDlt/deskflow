import { solveChallenge, type Challenge } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";
import { describe, expect, it } from "vitest";
import { createCaptchaChallengeResponse, verifyCaptcha } from "./captcha";

// Joue le rôle du navigateur : demande un défi et le résout.
async function solvedPayload() {
  const response = await createCaptchaChallengeResponse(new Request("http://test/"));
  const challenge = (await response.json()) as Challenge;
  const solution = await solveChallenge({ challenge, deriveKey });
  if (!solution) throw new Error("défi non résolu");
  return { challenge, solution };
}

// Le widget envoie la solution encodée en base64.
const toBase64 = (payload: object) => Buffer.from(JSON.stringify(payload)).toString("base64");

// Chaque résolution prend jusqu'à ~1 s : délai par test relevé à 20 s.
describe("captcha ALTCHA", { timeout: 20_000 }, () => {
  it("envoie un défi qui n'est jamais mis en cache", async () => {
    const response = await createCaptchaChallengeResponse(new Request("http://test/"));
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("accepte une solution correcte", async () => {
    expect(await verifyCaptcha(toBase64(await solvedPayload()))).toBe(true);
  });

  it("refuse de réutiliser une solution déjà acceptée", async () => {
    const payload = toBase64(await solvedPayload());
    expect(await verifyCaptcha(payload)).toBe(true);
    expect(await verifyCaptcha(payload)).toBe(false);
  });

  it("refuse une solution fausse", async () => {
    // La preuve est la clé dérivée (résultat du calcul PBKDF2), pas le compteur :
    // on falsifie donc la clé, en changeant son dernier caractère hexadécimal.
    const { challenge, solution } = await solvedPayload();
    const key = solution.derivedKey;
    const derivedKey = key.slice(0, -1) + (key.endsWith("0") ? "1" : "0");
    const wrong = { challenge, solution: { ...solution, derivedKey } };
    expect(await verifyCaptcha(toBase64(wrong))).toBe(false);
  });

  it("refuse un défi falsifié (signature invalide)", async () => {
    const { challenge, solution } = await solvedPayload();
    const forged = { challenge: { ...challenge, signature: "0".repeat(64) }, solution };
    expect(await verifyCaptcha(toBase64(forged))).toBe(false);
  });

  it.each([undefined, null, "", "pas-du-base64", 42])("refuse un captcha absent ou invalide (%j)", async (payload) => {
    expect(await verifyCaptcha(payload)).toBe(false);
  });
});
