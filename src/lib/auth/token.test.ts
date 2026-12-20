import { describe, expect, it } from "vitest";
import {
  API_TOKEN_PREFIX,
  apiTokenPreview,
  generateSecureRandomString,
  generateToken,
  hashSecret,
  parseApiToken,
  parseToken,
  verifySecret,
} from "./token";

describe("generateSecureRandomString", () => {
  it("produit 24 caractères de l'alphabet sans ambiguïté", () => {
    const value = generateSecureRandomString();
    expect(value).toMatch(/^[a-km-z2-9]{24}$/);
  });

  it("ne produit jamais deux fois la même valeur", () => {
    const values = new Set(Array.from({ length: 1000 }, generateSecureRandomString));
    expect(values.size).toBe(1000);
  });
});

describe("generateToken / parseToken", () => {
  it("assemble id et secret en « id.secret » et sait les relire", () => {
    const { id, secret, token } = generateToken();
    expect(token).toBe(`${id}.${secret}`);
    expect(parseToken(token)).toEqual({ id, secret });
  });

  it.each(["", "abc", "a.b.c", ".secret", "id."])("refuse le jeton mal formé %j", (token) => {
    expect(parseToken(token)).toBeNull();
  });
});

describe("hashSecret / verifySecret", () => {
  it("ne stocke jamais le secret en clair", () => {
    expect(hashSecret("mon-secret")).not.toContain("mon-secret");
    expect(hashSecret("mon-secret")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("accepte le bon secret", () => {
    const { secret } = generateToken();
    expect(verifySecret(secret, hashSecret(secret))).toBe(true);
  });

  it("refuse un autre secret", () => {
    const { secret } = generateToken();
    expect(verifySecret(`${secret}x`, hashSecret(secret))).toBe(false);
  });

  it("refuse un hash stocké de mauvaise longueur sans planter", () => {
    expect(verifySecret("secret", "abcd")).toBe(false);
  });
});

describe("jetons API", () => {
  it("se lisent avec leur préfixe dfk_", () => {
    const { id, secret, token } = generateToken();
    expect(parseApiToken(`${API_TOKEN_PREFIX}${token}`)).toEqual({ id, secret });
  });

  it("refuse un jeton de session (sans préfixe)", () => {
    expect(parseApiToken(generateToken().token)).toBeNull();
  });

  it("l'aperçu montre le début de l'id, jamais le secret", () => {
    expect(apiTokenPreview("abcdefgh")).toBe("dfk_abcd••••");
  });
});
