import { describe, expect, it } from "vitest";
import type { TicketStatus } from "./ticket-status";
import {
  allowedTransitions,
  canComment,
  canSeeInternalNotes,
  checkAssign,
  checkTransition,
  statusAfterRequesterReply,
  transitionLabel,
  validateCommentBody,
} from "./ticket-workflow";

const requester = { id: 1, role: "EMPLOYEE" as const };
const otherEmployee = { id: 2, role: "EMPLOYEE" as const };
const agent = { id: 3, role: "AGENT" as const };
const admin = { id: 4, role: "ADMIN" as const };

const now = new Date("2027-01-15T12:00:00Z");
const ticket = (status: TicketStatus, resolvedAt: Date | null = null) => ({ status, requesterId: 1, resolvedAt });
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);

describe("checkTransition : machine à états", () => {
  it.each([
    ["NOUVEAU", "RESOLU"],
    ["NOUVEAU", "CLOTURE"],
    ["EN_ATTENTE", "RESOLU"],
    ["CLOTURE", "EN_COURS"],
    ["EN_COURS", "EN_COURS"],
  ] as const)("refuse %s → %s (409), même à un administrateur", (from, to) => {
    expect(checkTransition(ticket(from), to, admin, now)).toMatchObject({ ok: false, status: 409 });
  });
});

describe("checkTransition : travail du technicien", () => {
  it.each([
    ["NOUVEAU", "EN_COURS"],
    ["EN_COURS", "EN_ATTENTE"],
    ["EN_ATTENTE", "EN_COURS"],
    ["EN_COURS", "RESOLU"],
  ] as const)("%s → %s : technicien et admin oui, demandeur non (403)", (from, to) => {
    expect(checkTransition(ticket(from), to, agent, now).ok).toBe(true);
    expect(checkTransition(ticket(from), to, admin, now).ok).toBe(true);
    expect(checkTransition(ticket(from), to, requester, now)).toMatchObject({ ok: false, status: 403 });
  });
});

describe("checkTransition : clôture", () => {
  it("le demandeur clôture son ticket résolu", () => {
    expect(checkTransition(ticket("RESOLU", daysAgo(1)), "CLOTURE", requester, now).ok).toBe(true);
  });

  it("un administrateur peut clôturer", () => {
    expect(checkTransition(ticket("RESOLU", daysAgo(1)), "CLOTURE", admin, now).ok).toBe(true);
  });

  it.each([agent, otherEmployee])("refuse la clôture à %j (403)", (user) => {
    expect(checkTransition(ticket("RESOLU", daysAgo(1)), "CLOTURE", user, now)).toMatchObject({ ok: false, status: 403 });
  });
});

describe("checkTransition : réouverture sous 7 jours", () => {
  it("le demandeur rouvre un ticket résolu depuis 6 jours", () => {
    expect(checkTransition(ticket("RESOLU", daysAgo(6)), "EN_COURS", requester, now).ok).toBe(true);
  });

  it("refuse après 7 jours (409)", () => {
    expect(checkTransition(ticket("RESOLU", daysAgo(7)), "EN_COURS", requester, now)).toMatchObject({
      ok: false,
      status: 409,
    });
  });

  it("un technicien peut rouvrir, dans le même délai", () => {
    expect(checkTransition(ticket("RESOLU", daysAgo(2)), "EN_COURS", agent, now).ok).toBe(true);
    expect(checkTransition(ticket("RESOLU", daysAgo(8)), "EN_COURS", agent, now).ok).toBe(false);
  });

  it("un autre demandeur ne peut pas rouvrir (403)", () => {
    expect(checkTransition(ticket("RESOLU", daysAgo(1)), "EN_COURS", otherEmployee, now)).toMatchObject({
      ok: false,
      status: 403,
    });
  });
});

describe("allowedTransitions", () => {
  it.each([
    ["NOUVEAU", agent, ["EN_COURS"]],
    ["EN_COURS", agent, ["EN_ATTENTE", "RESOLU"]],
    ["EN_COURS", requester, []],
    ["EN_ATTENTE", agent, ["EN_COURS"]],
    ["RESOLU", requester, ["EN_COURS", "CLOTURE"]],
    ["RESOLU", agent, ["EN_COURS"]],
    ["RESOLU", admin, ["EN_COURS", "CLOTURE"]],
    ["CLOTURE", admin, []],
  ] as const)("%s pour %j → %j", (status, user, expected) => {
    expect(allowedTransitions(ticket(status, daysAgo(1)), user, now)).toEqual(expected);
  });
});

describe("transitionLabel", () => {
  it.each([
    ["NOUVEAU", "EN_COURS", "Prendre en charge"],
    ["EN_COURS", "EN_ATTENTE", "Mettre en attente"],
    ["EN_ATTENTE", "EN_COURS", "Reprendre"],
    ["EN_COURS", "RESOLU", "Marquer résolu"],
    ["RESOLU", "CLOTURE", "Clôturer"],
    ["RESOLU", "EN_COURS", "Rouvrir"],
  ] as const)("%s → %s : %s", (from, to, label) => {
    expect(transitionLabel(from, to)).toBe(label);
  });
});

describe("statusAfterRequesterReply", () => {
  it("un ticket en attente repart en cours quand le demandeur répond", () => {
    expect(statusAfterRequesterReply(ticket("EN_ATTENTE"), 1)).toBe("EN_COURS");
  });

  it("rien ne change si c'est quelqu'un d'autre ou un autre statut", () => {
    expect(statusAfterRequesterReply(ticket("EN_ATTENTE"), 3)).toBeNull();
    expect(statusAfterRequesterReply(ticket("EN_COURS"), 1)).toBeNull();
  });
});

describe("commentaires", () => {
  it("seuls techniciens et administrateurs voient les notes internes", () => {
    expect(canSeeInternalNotes("EMPLOYEE")).toBe(false);
    expect(canSeeInternalNotes("AGENT")).toBe(true);
    expect(canSeeInternalNotes("ADMIN")).toBe(true);
  });

  it("plus d'échange sur un ticket clôturé", () => {
    expect(canComment("CLOTURE")).toBe(false);
    expect(canComment("RESOLU")).toBe(true);
  });

  it("valide le message", () => {
    expect(validateCommentBody("  Bonjour  ")).toEqual({ ok: true, value: "Bonjour" });
    expect(validateCommentBody("   ").ok).toBe(false);
    expect(validateCommentBody(undefined).ok).toBe(false);
    expect(validateCommentBody("x".repeat(5001)).ok).toBe(false);
  });
});

describe("checkAssign", () => {
  it("un technicien s'assigne un ticket ouvert sans technicien", () => {
    expect(checkAssign({ status: "NOUVEAU", assigneeId: null }, agent).ok).toBe(true);
    expect(checkAssign({ status: "EN_ATTENTE", assigneeId: null }, admin).ok).toBe(true);
  });

  it("refuse à un demandeur (403)", () => {
    expect(checkAssign({ status: "NOUVEAU", assigneeId: null }, requester)).toMatchObject({ ok: false, status: 403 });
  });

  it.each([
    [{ status: "RESOLU", assigneeId: null }, "déjà résolu"],
    [{ status: "CLOTURE", assigneeId: null }, "déjà résolu"],
    [{ status: "EN_COURS", assigneeId: 3 }, "déjà assigné"],
    [{ status: "EN_COURS", assigneeId: 99 }, "autre technicien"],
  ] as const)("refuse %j (409)", (ticket, reason) => {
    const result = checkAssign(ticket, agent);
    expect(result).toMatchObject({ ok: false, status: 409 });
    if (!result.ok) expect(result.reason).toContain(reason);
  });
});
