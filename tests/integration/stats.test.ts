// Tableau de bord sur un petit jeu de démo en base : les chiffres renvoyés par
// l'API correspondent à ce qu'on compte à la main.
import { beforeEach, describe, expect, it } from "vitest";
import { GET as exportCsv } from "@/app/api/stats/export/route";
import { GET as stats } from "@/app/api/stats/route";
import { db } from "@/db";
import { tickets, users } from "@/db/schema";
import { ACCOUNTS, makeRequest, resetDatabase, sessionCookie } from "./helpers";
import { eq } from "drizzle-orm";

let admin: string, agent: string;
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);

beforeEach(async () => {
  await resetDatabase();
  [admin, agent] = await Promise.all([sessionCookie(ACCOUNTS.admin.email), sessionCookie(ACCOUNTS.agent.email)]);
  const [requester] = await db.select().from(users).where(eq(users.email, ACCOUNTS.employee.email));
  const [tech] = await db.select().from(users).where(eq(users.email, ACCOUNTS.agent.email));
  const ticket = (values: Partial<typeof tickets.$inferInsert>) => ({
    title: "Ticket de démo",
    description: "Description du ticket de démo.",
    priority: "NORMALE" as const,
    status: "NOUVEAU" as const,
    categoryId: 1,
    requesterId: requester.id,
    createdAt: hoursAgo(2),
    slaDueAt: hoursAgo(-20),
    ...values,
  });
  await db.insert(tickets).values([
    ticket({ categoryId: 2, title: "=HYPERLINK(\"x\")" }), // ouvert, à l'heure
    ticket({ categoryId: 2, priority: "CRITIQUE", status: "EN_COURS", assigneeId: tech.id, slaDueAt: hoursAgo(1) }), // en retard
    ticket({ status: "RESOLU", assigneeId: tech.id, createdAt: hoursAgo(10), resolvedAt: hoursAgo(4), slaDueAt: hoursAgo(2) }), // 6 h, respecté
    ticket({ status: "CLOTURE", assigneeId: tech.id, createdAt: hoursAgo(30), resolvedAt: hoursAgo(20), slaDueAt: hoursAgo(25) }), // 10 h, dépassé
  ]);
});

describe("GET /api/stats", () => {
  it("réservé aux administrateurs", async () => {
    expect((await stats(makeRequest("/api/stats", { cookie: agent }), undefined)).status).toBe(403);
    expect((await exportCsv(makeRequest("/api/stats/export", { cookie: agent }), undefined)).status).toBe(403);
  });

  it("indicateurs justes sur le jeu de démo", async () => {
    const body = await (await stats(makeRequest("/api/stats", { cookie: admin }), undefined)).json();
    expect(body).toMatchObject({ open: 2, late: 1, lateCritical: 1, avgResolutionMinutes: 8 * 60, slaPercent: 50 });
    expect(body.openByCategory.slice(0, 2)).toEqual([
      { id: 2, name: "Logiciel", open: 2 },
      { id: 3, name: "Accès", open: 0 },
    ]);
    expect(body.technicians).toEqual([
      { id: expect.any(Number), name: "Technicien", open: 1, avgResolutionMinutes: 8 * 60, slaPercent: 50 },
    ]);
    expect(body.createdPerDay).toHaveLength(14);
    expect(body.createdPerDay.reduce((sum: number, d: { count: number }) => sum + d.count, 0)).toBe(4);
  });
});

describe("GET /api/stats/export", () => {
  it("CSV téléchargeable, formules neutralisées", async () => {
    const response = await exportCsv(makeRequest("/api/stats/export", { cookie: admin }), undefined);
    expect(response.headers.get("content-type")).toContain("text/csv");
    expect(response.headers.get("content-disposition")).toMatch(/attachment; filename="deskflow-tickets-/);
    const lines = (await response.text()).replace(/^\uFEFF/, "").trim().split("\r\n");
    expect(lines[0]).toBe("N°;Titre;Catégorie;Priorité;Statut;Demandeur;Technicien;Créé le;Échéance SLA;Résolu le;Délai respecté");
    expect(lines).toHaveLength(5);
    expect(lines.some((l) => l.includes(`"'=HYPERLINK(""x"")"`))).toBe(true);
    expect(lines.filter((l) => l.endsWith(";Oui"))).toHaveLength(1);
    expect(lines.filter((l) => l.endsWith(";Non"))).toHaveLength(1);
  });
});
