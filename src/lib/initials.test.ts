import { describe, expect, it } from "vitest";
import { getInitials } from "./initials";

describe("getInitials", () => {
  it("prend la première lettre des deux premiers mots", () => {
    expect(getInitials("Léa Moreau")).toBe("LM");
    expect(getInitials("Client 1")).toBe("C1");
  });

  it("prend deux lettres pour un mot seul", () => {
    expect(getInitials("Admin")).toBe("AD");
  });

  it("ignore les espaces superflus", () => {
    expect(getInitials("  hugo   bernard ")).toBe("HB");
  });

  it("renvoie « ? » pour un nom vide", () => {
    expect(getInitials("   ")).toBe("?");
  });
});
