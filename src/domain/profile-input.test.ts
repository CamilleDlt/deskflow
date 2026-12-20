import { describe, expect, it } from "vitest";
import { validateNewApiToken, validatePasswordChange, validateProfile } from "./profile-input";

describe("validateProfile", () => {
  it("nettoie le nom et met l'email en minuscules", () => {
    expect(validateProfile({ name: " Léa Moreau ", email: " Lea@App.fr " })).toEqual({
      ok: true,
      value: { name: "Léa Moreau", email: "lea@app.fr" },
    });
  });

  it("ignore un rôle glissé dans la requête", () => {
    const result = validateProfile({ name: "Léa", email: "lea@app.fr", role: "ADMIN", active: true });
    expect(result).toEqual({ ok: true, value: { name: "Léa", email: "lea@app.fr" } });
  });

  it("signale chaque champ invalide", () => {
    const result = validateProfile({ name: "L", email: "lea" });
    expect(result.ok ? [] : Object.keys(result.fields)).toEqual(["name", "email"]);
  });
});

describe("validatePasswordChange", () => {
  const check = (currentPassword: unknown, newPassword: unknown) => {
    const result = validatePasswordChange({ currentPassword, newPassword });
    return result.ok ? [] : Object.keys(result.fields);
  };

  it("accepte un nouveau mot de passe d'au moins 12 caractères", () => {
    expect(check("ancien-mot-de-passe", "x".repeat(12))).toEqual([]);
  });

  it.each([
    ["actuel absent", undefined, "nouveau-mot-de-passe", ["currentPassword"]],
    ["nouveau trop court", "ancien-mot-de-passe", "x".repeat(11), ["newPassword"]],
    ["nouveau trop long", "ancien-mot-de-passe", "x".repeat(129), ["newPassword"]],
    ["identique à l'actuel", "ancien-mot-de-passe", "ancien-mot-de-passe", ["newPassword"]],
  ])("refuse : %s", (_, current, next, expected) => {
    expect(check(current, next)).toEqual(expected);
  });
});

describe("validateNewApiToken", () => {
  it("accepte un nom et une portée connue", () => {
    expect(validateNewApiToken({ name: " Assistant IA ", scope: "READ" })).toEqual({
      ok: true,
      value: { name: "Assistant IA", scope: "READ" },
    });
  });

  it.each([
    [{ name: "", scope: "READ" }, "name"],
    [{ name: "x".repeat(61), scope: "READ" }, "name"],
    [{ name: "Script", scope: "ADMIN" }, "scope"],
    [{ name: "Script" }, "scope"],
  ])("refuse %j", (body, field) => {
    const result = validateNewApiToken(body);
    expect(result.ok ? [] : Object.keys(result.fields)).toEqual([field]);
  });
});
