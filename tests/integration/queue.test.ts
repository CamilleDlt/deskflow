// File d'attente, attribution et pause du délai SLA, sur les vraies routes.
// Critère de l'incrément 5 : un technicien s'assigne un ticket et le fait
// passer en cours ; les retards remontent en tête.
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as queue } from "@/app/api/queue/route";
import { POST as createTicket } from "@/app/api/tickets/route";
import { GET as detail } from "@/app/api/tickets/[id]/route";
import { POST as assign } from "@/app/api/tickets/[id]/assign/route";
import { POST as transition } from "@/app/api/tickets/[id]/transition/route";
import { db } from "@/db";
import { ticketHistory, tickets, users } from "@/db/schema";
import { ACCOUNTS, makeRequest, resetDatabase, sessionCookie } from "./helpers";

let employee: string, agent: string, admin: string;
let agentId: number;

const ctx = (id: number) => ({ params: Promise.resolve({ id: String(id) }) });

async function newTicket(title: string, priority: string, categoryId = 1): Promise<number> {
  const body = { title, description: "Description suffisamment longue.", priority, categoryId };
  const response = await createTicket(makeRequest("/api/tickets", { method: "POST", cookie: employee, body }), undefined);
  return (await response.json()).ticket.id;
}
const getQueue = (cookie: string | null, query = "") => queue(makeRequest(`/api/queue${query}`, { cookie }), undefined);
const assignTo = (cookie: string, id: number) =>
  assign(makeRequest(`/api/tickets/${id}/assign`, { method: "POST", cookie }), ctx(id));
const move = (cookie: string, id: number, to: string) =>
  transition(makeRequest(`/api/tickets/${id}/transition`, { method: "POST", cookie, body: { to } }), ctx(id));
const titles = (body: { items: { title: string }[] }) => body.items.map((t) => t.title);
const row = async (id: number) => (await db.select().from(tickets).where(eq(tickets.id, id)))[0];
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);

beforeEach(async () => {
  await resetDatabase();
  [employee, agent, admin] = await Promise.all(
    [ACCOUNTS.employee, ACCOUNTS.agent, ACCOUNTS.admin].map((a) => sessionCookie(a.email)),
  );
  [{ id: agentId }] = await db.select({ id: users.id }).from(users).where(eq(users.email, ACCOUNTS.agent.email));
});

describe("GET /api/queue", () => {
  it("réservée aux techniciens et administrateurs", async () => {
    expect((await getQueue(null)).status).toBe(401);
    expect((await getQueue(employee)).status).toBe(403);
    expect((await getQueue(agent)).status).toBe(200);
    expect((await getQueue(admin)).status).toBe(200);
  });

  it("retards d'abord, puis priorité, puis échéance ; tickets résolus exclus", async () => {
    const basse = await newTicket("Basse", "BASSE");
    await newTicket("Haute", "HAUTE");
    await newTicket("Critique", "CRITIQUE");
    const retard = await newTicket("Normale en retard", "NORMALE");
    const resolu = await newTicket("Déjà résolu", "CRITIQUE");
    await db.update(tickets).set({ slaDueAt: hoursAgo(1) }).where(eq(tickets.id, retard));
    await db.update(tickets).set({ status: "RESOLU", resolvedAt: new Date() }).where(eq(tickets.id, resolu));

    const body = await (await getQueue(agent)).json();
    expect(titles(body)).toEqual(["Normale en retard", "Critique", "Haute", "Basse"]);
    expect(body.items[0].late).toBe(true);
    expect(body.items.find((t: { id: number }) => t.id === basse).late).toBe(false);
    expect(body.summary).toMatchObject({ open: 4, unassigned: 4, late: 1, mine: 0 });
  });

  it("filtres : non assignés, à moi, en retard, catégorie", async () => {
    const mine = await newTicket("À moi", "HAUTE", 2);
    await newTicket("Libre", "HAUTE", 1);
    const late = await newTicket("En retard", "BASSE", 1);
    await assignTo(agent, mine);
    await db.update(tickets).set({ slaDueAt: hoursAgo(2) }).where(eq(tickets.id, late));

    expect(titles(await (await getQueue(agent, "?filter=mine")).json())).toEqual(["À moi"]);
    expect(titles(await (await getQueue(agent, "?filter=unassigned")).json())).toEqual(["En retard", "Libre"]);
    expect(titles(await (await getQueue(agent, "?filter=late")).json())).toEqual(["En retard"]);
    expect(titles(await (await getQueue(agent, "?category=2")).json())).toEqual(["À moi"]);
    // « À moi » vu par un autre technicien (l'admin) : vide.
    expect(titles(await (await getQueue(admin, "?filter=mine")).json())).toEqual([]);
  });
});

describe("POST /api/tickets/:id/assign", () => {
  it("le technicien s'assigne le ticket, puis le fait passer en cours", async () => {
    const id = await newTicket("Imprimante hors ligne", "HAUTE");
    const response = await assignTo(agent, id);
    expect(response.status).toBe(200);
    expect(await row(id)).toMatchObject({ assigneeId: agentId, status: "NOUVEAU" });

    expect((await move(agent, id, "EN_COURS")).status).toBe(200);
    expect(await row(id)).toMatchObject({ assigneeId: agentId, status: "EN_COURS" });

    const history = await db.select().from(ticketHistory).where(eq(ticketHistory.ticketId, id));
    expect(history.map((h) => [h.fromStatus, h.toStatus, h.assignedToId])).toEqual([
      [null, "NOUVEAU", null],
      ["NOUVEAU", "NOUVEAU", agentId],
      ["NOUVEAU", "EN_COURS", null],
    ]);

    const { ticket } = await (await detail(makeRequest(`/api/tickets/${id}`, { cookie: employee }), ctx(id))).json();
    expect(ticket.history[1]).toMatchObject({ assignedTo: { name: "Technicien" } });
  });

  it("« Prendre en charge » sans attribution préalable inscrit aussi l'attribution", async () => {
    const id = await newTicket("Sans attribution", "HAUTE");
    await move(agent, id, "EN_COURS");
    const history = await db.select().from(ticketHistory).where(eq(ticketHistory.ticketId, id));
    expect(history.filter((h) => h.assignedToId === agentId)).toHaveLength(1);
  });

  it("refuse : demandeur (403), déjà assigné (409), résolu (409), autre site (403)", async () => {
    const id = await newTicket("Un ticket", "HAUTE");
    expect((await assignTo(employee, id)).status).toBe(403);
    expect((await assignTo(agent, id)).status).toBe(200);
    expect((await assignTo(agent, id)).status).toBe(409);
    const taken = await assignTo(admin, id);
    expect(taken.status).toBe(409);
    expect((await taken.json()).error).toMatch(/autre technicien/);

    const resolved = await newTicket("Résolu", "HAUTE");
    await db.update(tickets).set({ status: "RESOLU" }).where(eq(tickets.id, resolved));
    expect((await assignTo(agent, resolved)).status).toBe(409);

    const foreign = makeRequest(`/api/tickets/${id}/assign`, { method: "POST", cookie: agent, origin: "https://evil.example" });
    expect((await assign(foreign, ctx(id))).status).toBe(403);
  });
});

describe("pause du délai SLA", () => {
  it("suspend le délai en attente et repousse l'échéance à la reprise", async () => {
    const id = await newTicket("Attente du demandeur", "HAUTE");
    await move(agent, id, "EN_COURS");
    await move(agent, id, "EN_ATTENTE");
    const paused = await row(id);
    expect(paused.slaPausedAt).toBeInstanceOf(Date);

    // Simule une pause de 3 heures.
    await db.update(tickets).set({ slaPausedAt: hoursAgo(3) }).where(eq(tickets.id, id));
    await move(agent, id, "EN_COURS");
    const resumed = await row(id);
    expect(resumed.slaPausedAt).toBeNull();
    const shift = resumed.slaDueAt.getTime() - paused.slaDueAt.getTime();
    expect(Math.abs(shift - 3 * 3_600_000)).toBeLessThan(5_000);
  });

  it("un ticket en pause n'est jamais compté en retard", async () => {
    const id = await newTicket("En pause", "HAUTE");
    await move(agent, id, "EN_COURS");
    await move(agent, id, "EN_ATTENTE");
    await db.update(tickets).set({ slaDueAt: hoursAgo(5) }).where(eq(tickets.id, id));
    const body = await (await getQueue(agent)).json();
    expect(body.items[0].late).toBe(false);
    expect(body.summary.late).toBe(0);
  });
});
