import { describe, expect, it } from "vitest";
import {
  checkLoginThrottle,
  emailFailures,
  ipFailures,
  normalizeEmail,
  throttle,
  type LoginAttempt,
} from "./login-throttle";

const now = new Date("2027-01-11T10:00:00Z");
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60 * 1000);
const fail = (m: number): LoginAttempt => ({ attemptedAt: minutesAgo(m), success: false });
const ok = (m: number): LoginAttempt => ({ attemptedAt: minutesAgo(m), success: true });

describe("throttle", () => {
  it("laisse passer sous le seuil", () => {
    expect(throttle([1, 2, 3, 4].map(minutesAgo), 5, now)).toEqual({ allowed: true });
  });

  it("bloque au seuil jusqu'à la sortie du plus ancien échec", () => {
    // Le plus ancien a 10 min : il sort de la fenêtre de 15 min dans 5 min.
    const result = throttle([10, 8, 6, 4, 2].map(minutesAgo), 5, now);
    expect(result).toEqual({ allowed: false, retryAfterSeconds: 5 * 60 });
  });

  it("au-delà du seuil, attend que l'on repasse sous le seuil", () => {
    // 7 échecs, seuil 5 : les 3 plus anciens (14, 12, 10 min) doivent sortir.
    const result = throttle([14, 12, 10, 8, 6, 4, 2].map(minutesAgo), 5, now);
    expect(result).toEqual({ allowed: false, retryAfterSeconds: 5 * 60 });
  });
});

describe("emailFailures", () => {
  it("ignore les échecs de plus de 15 minutes", () => {
    expect(emailFailures([fail(20), fail(16), fail(5)], now)).toHaveLength(1);
  });

  it("remet le compteur à zéro après une connexion réussie", () => {
    expect(emailFailures([fail(10), fail(9), ok(8), fail(3)], now)).toHaveLength(1);
  });
});

describe("ipFailures", () => {
  it("ne remet pas le compteur à zéro après une réussite", () => {
    expect(ipFailures([fail(10), fail(9), ok(8), fail(3)], now)).toHaveLength(3);
  });

  it("ne compte pas les réussites", () => {
    expect(ipFailures([ok(1), ok(2), ok(3)], now)).toHaveLength(0);
  });
});

describe("checkLoginThrottle", () => {
  const fiveFailures = [10, 8, 6, 4, 2].map(fail);

  it("bloque un email après 5 échecs", () => {
    expect(checkLoginThrottle(fiveFailures, [], now).allowed).toBe(false);
  });

  it("débloque l'email après une réussite", () => {
    expect(checkLoginThrottle([...fiveFailures, ok(1)], [], now).allowed).toBe(true);
  });

  it("bloque une IP après 20 échecs, même sur des emails différents", () => {
    const twenty = Array.from({ length: 20 }, (_, i) => fail(i * 0.5));
    expect(checkLoginThrottle([], twenty, now).allowed).toBe(false);
    expect(checkLoginThrottle([], twenty.slice(1), now).allowed).toBe(true);
  });

  it("garde l'attente la plus longue si les deux règles bloquent", () => {
    const ip = Array.from({ length: 20 }, (_, i) => fail(14 - i * 0.1)); // plus ancien : 14 min
    const result = checkLoginThrottle(fiveFailures, ip, now);
    // Email : 5 min d'attente. IP : 20 échecs, le plus ancien sort dans 1 min.
    expect(result).toEqual({ allowed: false, retryAfterSeconds: 5 * 60 });
  });
});

describe("normalizeEmail", () => {
  it("ignore la casse et les espaces", () => {
    expect(normalizeEmail("  Admin@App-DeskFlow.fr ")).toBe("admin@app-deskflow.fr");
  });
});
