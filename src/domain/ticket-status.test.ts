import { describe, expect, it } from "vitest";
import { canTransition } from "./ticket-status";

describe("canTransition", () => {
  it("autorise NOUVEAU vers EN_COURS", () => {
    expect(canTransition("NOUVEAU", "EN_COURS")).toBe(true);
  });

  it("refuse de clôturer un ticket jamais traité", () => {
    expect(canTransition("NOUVEAU", "CLOTURE")).toBe(false);
  });

  it("bloque toute transition depuis CLOTURE", () => {
    expect(canTransition("CLOTURE", "EN_COURS")).toBe(false);
  });
});
