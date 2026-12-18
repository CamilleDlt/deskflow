import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("hashPassword / verifyPassword", () => {
  it("produit un hash Argon2id, jamais le mot de passe en clair", async () => {
    const hashed = await hashPassword("secret123");
    expect(hashed.startsWith("$argon2id$")).toBe(true);
    expect(hashed).not.toContain("secret123");
  });

  it("accepte le bon mot de passe", async () => {
    const hashed = await hashPassword("secret123");
    expect(await verifyPassword(hashed, "secret123")).toBe(true);
  });

  it("refuse un mauvais mot de passe", async () => {
    const hashed = await hashPassword("secret123");
    expect(await verifyPassword(hashed, "secret124")).toBe(false);
  });

  it("donne un hash différent à chaque appel (sel aléatoire)", async () => {
    const a = await hashPassword("secret123");
    const b = await hashPassword("secret123");
    expect(a).not.toBe(b);
  });
});
