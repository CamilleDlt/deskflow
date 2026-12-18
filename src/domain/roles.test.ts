import { describe, expect, it } from "vitest";
import { hasMinRole } from "./roles";

describe("hasMinRole", () => {
  it("accepte le rôle exact", () => {
    expect(hasMinRole("AGENT", "AGENT")).toBe(true);
  });

  it("accepte un rôle supérieur", () => {
    expect(hasMinRole("ADMIN", "AGENT")).toBe(true);
    expect(hasMinRole("ADMIN", "EMPLOYEE")).toBe(true);
  });

  it("refuse un rôle inférieur", () => {
    expect(hasMinRole("EMPLOYEE", "AGENT")).toBe(false);
    expect(hasMinRole("AGENT", "ADMIN")).toBe(false);
  });
});
