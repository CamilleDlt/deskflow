import { describe, expect, it } from "vitest";
import { pageCount, parseTicketId, parseTicketListQuery, ticketNumber, validateNewTicket } from "./ticket-input";

const valid = {
  title: "Outlook se ferme au démarrage",
  description: "Depuis la mise à jour de ce matin, Outlook se ferme seul.",
  priority: "HAUTE",
  categoryId: 2,
};

describe("validateNewTicket", () => {
  it("accepte un ticket complet et retire les espaces superflus", () => {
    const result = validateNewTicket({ ...valid, title: "  Outlook se ferme au démarrage  " });
    expect(result).toEqual({ ok: true, value: { ...valid, priority: "HAUTE", categoryId: 2 } });
  });

  it("accepte une catégorie envoyée en texte", () => {
    expect(validateNewTicket({ ...valid, categoryId: "2" }).ok).toBe(true);
  });

  it("signale chaque champ manquant", () => {
    const result = validateNewTicket({});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["categoryId", "description", "priority", "title"]);
  });

  it.each([
    ["title", "abc"],
    ["title", "x".repeat(121)],
    ["description", "trop court".slice(0, 5)],
    ["description", "x".repeat(5001)],
    ["priority", "URGENTE"],
    ["categoryId", 0],
    ["categoryId", 1.5],
    ["categoryId", "abc"],
  ])("refuse %s = %j", (field, value) => {
    const result = validateNewTicket({ ...valid, [field]: value });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors)).toEqual([field]);
  });

  it("refuse un titre fait seulement d'espaces", () => {
    expect(validateNewTicket({ ...valid, title: "        " }).ok).toBe(false);
  });
});

describe("parseTicketListQuery", () => {
  it("lit le statut et la page", () => {
    expect(parseTicketListQuery({ status: "EN_COURS", page: "3" })).toEqual({ status: "EN_COURS", page: 3 });
  });

  it.each([
    [{}, { status: null, page: 1 }],
    [{ status: "INCONNU", page: "0" }, { status: null, page: 1 }],
    [{ status: ["NOUVEAU", "RESOLU"], page: "-2" }, { status: null, page: 1 }],
    [{ page: "2.5" }, { status: null, page: 1 }],
  ])("ignore les valeurs invalides %j", (params, expected) => {
    expect(parseTicketListQuery(params)).toEqual(expected);
  });
});

describe("pageCount", () => {
  it.each([
    [0, 1],
    [1, 1],
    [10, 1],
    [11, 2],
    [25, 3],
  ])("%i tickets → %i page(s)", (total, pages) => {
    expect(pageCount(total)).toBe(pages);
  });
});

it("formate le numéro d'un ticket", () => {
  expect(ticketNumber(1042)).toBe("#1042");
});

describe("parseTicketId", () => {
  it("lit un identifiant", () => {
    expect(parseTicketId("42")).toBe(42);
  });

  it.each(["0", "-1", "1.5", "abc", "42abc", "007", "", "99999999999"])("refuse %j", (value) => {
    expect(parseTicketId(value)).toBeNull();
  });
});
