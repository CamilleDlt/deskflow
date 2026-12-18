import { describe, expect, it } from "vitest";
import { activeHref, navForRole } from "./nav";

const labels = (role?: Parameters<typeof navForRole>[0]) =>
  navForRole(role).flatMap((s) => s.items.map((i) => i.label));

describe("navForRole", () => {
  it("montre au demandeur uniquement ses tickets", () => {
    expect(labels("EMPLOYEE")).toEqual(["Mes tickets", "Nouveau ticket"]);
    expect(navForRole("EMPLOYEE").map((s) => s.title)).toEqual(["Support"]);
  });

  it("ajoute la file d'attente pour le technicien", () => {
    expect(labels("AGENT")).toContain("File d'attente");
    expect(labels("AGENT")).not.toContain("Administration");
  });

  it("montre tout à l'admin", () => {
    expect(labels("ADMIN")).toHaveLength(5);
  });
});

describe("activeHref", () => {
  const hrefs = ["/tickets", "/tickets/new", "/queue"];

  it("choisit le lien exact", () => {
    expect(activeHref("/queue", hrefs)).toBe("/queue");
  });

  it("garde « Mes tickets » actif sur le détail d'un ticket", () => {
    expect(activeHref("/tickets/42", hrefs)).toBe("/tickets");
  });

  it("préfère le préfixe le plus long", () => {
    expect(activeHref("/tickets/new", hrefs)).toBe("/tickets/new");
  });

  it("ne confond pas /queue et /queueX", () => {
    expect(activeHref("/queueX", hrefs)).toBeNull();
  });
});
