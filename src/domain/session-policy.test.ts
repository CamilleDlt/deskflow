import { describe, expect, it } from "vitest";
import { isSessionExpired, sessionExpiresAt, shouldRenewSession } from "./session-policy";

const now = new Date("2027-01-11T10:00:00Z");
const inDays = (days: number) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

describe("sessionExpiresAt", () => {
  it("fixe l'expiration à 7 jours", () => {
    expect(sessionExpiresAt(now)).toEqual(inDays(7));
  });
});

describe("isSessionExpired", () => {
  it("garde valide une session qui expire plus tard", () => {
    expect(isSessionExpired(inDays(1), now)).toBe(false);
  });

  it("considère expirée une session à l'instant exact d'expiration", () => {
    expect(isSessionExpired(now, now)).toBe(true);
  });

  it("considère expirée une session passée", () => {
    expect(isSessionExpired(inDays(-1), now)).toBe(true);
  });
});

describe("shouldRenewSession", () => {
  it("ne prolonge pas une session récente (6 jours restants)", () => {
    expect(shouldRenewSession(inDays(6), now)).toBe(false);
  });

  it("ne prolonge pas à exactement 3 jours restants", () => {
    expect(shouldRenewSession(inDays(3), now)).toBe(false);
  });

  it("prolonge quand il reste moins de 3 jours", () => {
    expect(shouldRenewSession(inDays(2.9), now)).toBe(true);
  });
});
