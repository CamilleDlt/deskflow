import { describe, expect, it } from "vitest";
import {
  checkSelfUpdate,
  parseDuration,
  validateCategoryName,
  validateNewUser,
  validateSlaPolicies,
  validateUserUpdate,
} from "./admin-input";
import { formatDuration } from "./sla";

describe("validateNewUser", () => {
  const valid = { name: "  Léa Moreau ", email: " Lea.Moreau@Entreprise.fr", role: "EMPLOYEE", password: "un-mot-de-passe" };

  it("nettoie le nom et met l'email en minuscules", () => {
    expect(validateNewUser(valid)).toEqual({
      ok: true,
      value: { name: "Léa Moreau", email: "lea.moreau@entreprise.fr", role: "EMPLOYEE", password: "un-mot-de-passe" },
    });
  });

  it("signale chaque champ invalide", () => {
    const result = validateNewUser({ name: "L", email: "pas-un-email", role: "ROOT", password: "court" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.fields).sort()).toEqual(["email", "name", "password", "role"]);
  });

  it("refuse un corps vide", () => {
    expect(validateNewUser(null).ok).toBe(false);
  });
});

describe("validateUserUpdate", () => {
  it("ne garde que les champs envoyés", () => {
    expect(validateUserUpdate({ active: false })).toEqual({ ok: true, value: { active: false } });
    expect(validateUserUpdate({ role: "AGENT", name: "Hugo" })).toEqual({ ok: true, value: { role: "AGENT", name: "Hugo" } });
  });

  it("un mot de passe vide veut dire « inchangé »", () => {
    expect(validateUserUpdate({ password: "" })).toEqual({ ok: true, value: {} });
  });

  it("refuse les valeurs invalides", () => {
    const result = validateUserUpdate({ active: "non", role: "ROOT", password: "court" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.fields).sort()).toEqual(["active", "password", "role"]);
  });
});

describe("checkSelfUpdate", () => {
  it("un admin ne peut ni se désactiver ni se rétrograder", () => {
    expect(checkSelfUpdate(1, 1, { active: false })).toMatch(/désactiver/);
    expect(checkSelfUpdate(1, 1, { role: "AGENT" })).toMatch(/rôle/);
  });

  it("il peut modifier son nom, et tout changer chez les autres", () => {
    expect(checkSelfUpdate(1, 1, { name: "Admin", role: "ADMIN", active: true })).toBeNull();
    expect(checkSelfUpdate(1, 2, { active: false, role: "EMPLOYEE" })).toBeNull();
  });
});

describe("validateCategoryName", () => {
  it.each([
    [{ name: " Téléphonie " }, true],
    [{ name: "X" }, false],
    [{ name: "x".repeat(41) }, false],
    [{}, false],
  ])("%j → %s", (body, ok) => {
    expect(validateCategoryName(body).ok).toBe(ok);
  });
});

describe("parseDuration", () => {
  it.each([
    ["15 min", 15],
    ["15", 15],
    ["1 h", 60],
    ["1h30", 90],
    ["1 h 30", 90],
    ["2 h 05 min", 125],
    ["2 j", 2880],
    ["3 jours", 4320],
    ["4 heures", 240],
  ])("« %s » → %i min", (input, minutes) => {
    expect(parseDuration(input)).toBe(minutes);
  });

  it.each(["", "abc", "0 min", "-5 min", "1,5 h", "2 semaines"])("refuse « %s »", (input) => {
    expect(parseDuration(input)).toBeNull();
  });

  it("relit tout ce que formatDuration écrit", () => {
    for (const minutes of [15, 60, 90, 240, 480, 1800, 2880, 7200]) {
      expect(parseDuration(formatDuration(minutes))).toBe(minutes);
    }
  });
});

describe("validateSlaPolicies", () => {
  const policies = [
    { priority: "CRITIQUE", takeMinutes: 15, resolveMinutes: 240 },
    { priority: "HAUTE", takeMinutes: 60, resolveMinutes: 480 },
    { priority: "NORMALE", takeMinutes: 240, resolveMinutes: 2880 },
    { priority: "BASSE", takeMinutes: 480, resolveMinutes: 7200 },
  ];

  it("accepte les quatre priorités", () => {
    const result = validateSlaPolicies({ policies });
    expect(result.ok && result.value).toHaveLength(4);
  });

  it("exige chaque priorité, des durées positives et une prise en charge plus courte", () => {
    const result = validateSlaPolicies({
      policies: [
        { priority: "CRITIQUE", takeMinutes: 300, resolveMinutes: 240 },
        { priority: "HAUTE", takeMinutes: 0, resolveMinutes: 480 },
        { priority: "NORMALE", takeMinutes: 60, resolveMinutes: 31 * 1440 },
      ],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.fields).sort()).toEqual([
        "BASSE.resolve",
        "BASSE.take",
        "CRITIQUE.take",
        "HAUTE.take",
        "NORMALE.resolve",
      ]);
    }
  });
});
