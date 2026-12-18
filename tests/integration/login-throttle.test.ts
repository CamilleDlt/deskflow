// Limitation des tentatives de connexion, sur la vraie route et une vraie base.
// Le captcha est remplacé par une version factice (« ok » = valide) : résoudre
// 25 vrais défis prendrait 25 secondes sans rien tester de plus.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/captcha", () => ({
  verifyCaptcha: async (payload: unknown) => payload === "ok",
}));

const { POST: login } = await import("@/app/api/auth/login/route");
const { ACCOUNTS, makeRequest, passwordOf, resetDatabase } = await import("./helpers");

function attempt(email: string, password: string, ip: string) {
  const body = { email, password, altcha: "ok" };
  return login(makeRequest("/api/auth/login", { method: "POST", body, ip }), undefined);
}

const { email } = ACCOUNTS.employee;
const goodPassword = passwordOf(email);

beforeEach(resetDatabase);

describe("limitation par email (5 échecs en 15 min)", () => {
  it("bloque le compte après 5 échecs, même avec le bon mot de passe", async () => {
    for (let i = 0; i < 5; i++) {
      expect((await attempt(email, "mauvais", "198.51.100.1")).status).toBe(401);
    }
    const blocked = await attempt(email, goodPassword, "198.51.100.2");
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(800);
    expect((await blocked.json()).error).toMatch(/Réessayez dans 15 minutes/);
  });

  it("n'affecte pas les autres comptes", async () => {
    for (let i = 0; i < 5; i++) await attempt(email, "mauvais", "198.51.100.1");
    const other = ACCOUNTS.agent.email;
    expect((await attempt(other, passwordOf(other), "198.51.100.1")).status).toBe(200);
  });

  it("remet le compteur à zéro après une connexion réussie", async () => {
    for (let i = 0; i < 4; i++) await attempt(email, "mauvais", "198.51.100.1");
    expect((await attempt(email, goodPassword, "198.51.100.1")).status).toBe(200);
    for (let i = 0; i < 4; i++) await attempt(email, "mauvais", "198.51.100.1");
    expect((await attempt(email, goodPassword, "198.51.100.1")).status).toBe(200);
  });
});

describe("limitation par IP (20 échecs en 15 min)", () => {
  it("bloque une IP qui essaie beaucoup d'emails, mais pas les autres IP", async () => {
    const attacker = "192.0.2.66";
    for (let i = 0; i < 20; i++) {
      expect((await attempt(`victime${i}@app-deskflow.fr`, "x", attacker)).status).toBe(401);
    }
    expect((await attempt(email, goodPassword, attacker)).status).toBe(429);
    expect((await attempt(email, goodPassword, "192.0.2.10")).status).toBe(200);
  });
});
