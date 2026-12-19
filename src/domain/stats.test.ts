// Jeu de démo fixe : chaque indicateur est vérifié à la main.
// « Maintenant » = jeudi 17 décembre 2026, 15 h à Paris (14 h UTC).
import { describe, expect, it } from "vitest";
import { computeDashboard, mondayKey, parisDayKey, type StatTicket } from "./stats";

const now = new Date("2026-12-17T14:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);
const daysAgo = (d: number) => hoursAgo(d * 24);

const base: StatTicket = {
  categoryId: 1,
  priority: "NORMALE",
  status: "NOUVEAU",
  assigneeId: null,
  createdAt: hoursAgo(1),
  resolvedAt: null,
  slaDueAt: hoursAgo(-10),
  slaPausedAt: null,
};
const t = (overrides: Partial<StatTicket>): StatTicket => ({ ...base, ...overrides });

const HUGO = 10;
const INES = 11;

const tickets: StatTicket[] = [
  // Ouverts
  t({ categoryId: 2 }), // Logiciel, à l'heure
  t({ categoryId: 2, priority: "CRITIQUE", assigneeId: HUGO, status: "EN_COURS", slaDueAt: hoursAgo(1) }), // en retard, critique
  t({ categoryId: 1, assigneeId: INES, status: "EN_COURS", slaDueAt: hoursAgo(2), createdAt: daysAgo(5) }), // en retard
  t({ categoryId: 3, assigneeId: INES, status: "EN_ATTENTE", slaDueAt: hoursAgo(5), slaPausedAt: hoursAgo(6), createdAt: daysAgo(20) }), // en pause : pas en retard
  // Résolus pendant la période (14 j)
  t({ assigneeId: HUGO, status: "RESOLU", createdAt: hoursAgo(10), resolvedAt: hoursAgo(6), slaDueAt: hoursAgo(2) }), // 4 h, respecté
  t({ assigneeId: HUGO, status: "CLOTURE", createdAt: daysAgo(3), resolvedAt: hoursAgo(64), slaDueAt: daysAgo(2.9) }), // 8 h, dépassé
  t({ assigneeId: INES, status: "CLOTURE", createdAt: daysAgo(10), resolvedAt: hoursAgo(228), slaDueAt: daysAgo(9) }), // 12 h, respecté
  // Résolu pendant la période précédente : 10 h
  t({ assigneeId: HUGO, status: "CLOTURE", createdAt: daysAgo(20), resolvedAt: hoursAgo(470), slaDueAt: daysAgo(19) }),
];

const categories = [
  { id: 1, name: "Matériel" },
  { id: 2, name: "Logiciel" },
  { id: 3, name: "Accès" },
  { id: 4, name: "Réseau" },
];
const technicians = [
  { id: HUGO, name: "Hugo Bernard" },
  { id: INES, name: "Inès Petit" },
];

const dashboard = computeDashboard(tickets, categories, technicians, now);

describe("jours de Paris", () => {
  it("parisDayKey suit le fuseau de Paris", () => {
    expect(parisDayKey(new Date("2026-12-17T23:30:00Z"))).toBe("2026-12-18");
  });

  it("mondayKey : lundi de la semaine, dimanche compris", () => {
    expect(mondayKey(now)).toBe("2026-12-14");
    expect(mondayKey(new Date("2026-12-20T20:00:00Z"))).toBe("2026-12-14"); // dimanche
    expect(mondayKey(new Date("2026-12-21T08:00:00Z"))).toBe("2026-12-21"); // lundi
  });
});

describe("computeDashboard", () => {
  it("tickets ouverts, retards (hors pause) et créés depuis lundi", () => {
    expect(dashboard.open).toBe(4);
    expect(dashboard.late).toBe(2);
    expect(dashboard.lateCritical).toBe(1);
    // Créés depuis lundi 14 : les 2 ouverts du jour, le résolu de ce matin, celui d'il y a 3 jours.
    expect(dashboard.createdSinceMonday).toBe(4);
  });

  it("temps moyen de résolution sur 14 jours, et tendance", () => {
    expect(dashboard.avgResolutionMinutes).toBe(8 * 60); // (4 + 8 + 12) / 3
    expect(dashboard.avgResolutionDelta).toBe(-2 * 60); // 8 h contre 10 h
  });

  it("respect des SLA : 2 résolus à temps sur 3", () => {
    expect(dashboard.slaPercent).toBe(67);
  });

  it("tickets créés par jour : 14 jours, aujourd'hui en dernier", () => {
    expect(dashboard.createdPerDay).toHaveLength(14);
    expect(dashboard.createdPerDay.at(-1)).toEqual({ day: "2026-12-17", count: 3 });
    expect(dashboard.createdPerDay[0].day).toBe("2026-12-04");
    expect(dashboard.createdPerDay.reduce((sum, d) => sum + d.count, 0)).toBe(6); // hors 20 jours
  });

  it("ouverts par catégorie, du plus chargé au moins chargé, catégories vides comprises", () => {
    expect(dashboard.openByCategory.map((c) => [c.name, c.open])).toEqual([
      ["Logiciel", 2],
      ["Accès", 1],
      ["Matériel", 1],
      ["Réseau", 0],
    ]);
  });

  it("charge par technicien", () => {
    expect(dashboard.technicians).toEqual([
      { id: HUGO, name: "Hugo Bernard", open: 1, avgResolutionMinutes: 6 * 60, slaPercent: 50 },
      { id: INES, name: "Inès Petit", open: 2, avgResolutionMinutes: 12 * 60, slaPercent: 100 },
    ]);
  });

  it("sans ticket résolu : pas de moyenne ni de pourcentage", () => {
    const empty = computeDashboard([], categories, technicians, now);
    expect(empty).toMatchObject({ open: 0, avgResolutionMinutes: null, avgResolutionDelta: null, slaPercent: null });
    expect(empty.technicians[0]).toMatchObject({ open: 0, avgResolutionMinutes: null, slaPercent: null });
  });
});
