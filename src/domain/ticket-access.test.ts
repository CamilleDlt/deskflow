import { describe, expect, it } from "vitest";
import { canSeeAllTickets, canSeeTicket } from "./ticket-access";

describe("canSeeAllTickets", () => {
  it.each([
    ["EMPLOYEE", false],
    ["AGENT", true],
    ["ADMIN", true],
  ] as const)("%s → %s", (role, expected) => {
    expect(canSeeAllTickets(role)).toBe(expected);
  });
});

describe("canSeeTicket", () => {
  const ticket = { requesterId: 7 };

  it("un demandeur voit son ticket", () => {
    expect(canSeeTicket({ id: 7, role: "EMPLOYEE" }, ticket)).toBe(true);
  });

  it("un demandeur ne voit pas le ticket d'un autre", () => {
    expect(canSeeTicket({ id: 8, role: "EMPLOYEE" }, ticket)).toBe(false);
  });

  it.each(["AGENT", "ADMIN"] as const)("un %s voit tous les tickets", (role) => {
    expect(canSeeTicket({ id: 8, role }, ticket)).toBe(true);
  });
});
