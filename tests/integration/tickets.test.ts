// Création et liste des tickets, sur les vraies routes et une vraie base.
// Règle centrale : un demandeur ne voit jamais les tickets des autres.
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as list, POST as create } from "@/app/api/tickets/route";
import { db } from "@/db";
import { ticketHistory, tickets, users } from "@/db/schema";
import { createSession } from "@/lib/auth/session";
import { ACCOUNTS, makeRequest, resetDatabase, SLA } from "./helpers";

// Session ouverte directement en base : la connexion est testée ailleurs.
async function cookieFor(email: string): Promise<string> {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  const { token } = await createSession(user.id);
  return `session_token=${token}`;
}

const newTicket = {
  title: "Outlook se ferme au démarrage",
  description: "Depuis la mise à jour de ce matin, Outlook se ferme seul.",
  priority: "HAUTE",
  categoryId: 2,
};

const post = (cookie: string | null, body: unknown, origin?: string | null) =>
  create(makeRequest("/api/tickets", { method: "POST", cookie, body, origin }), undefined);
const get = (cookie: string | null, query = "") => list(makeRequest(`/api/tickets${query}`, { cookie }), undefined);

let employee: string, other: string, agent: string;

beforeEach(async () => {
  await resetDatabase();
  // Une seconde demandeuse, pour vérifier le cloisonnement.
  const { hashPassword } = await import("@/lib/auth/password");
  await db.insert(users).values({
    name: "Client 2",
    email: "client2@app-deskflow.fr",
    passwordHash: await hashPassword("inutile-ici"),
  });
  employee = await cookieFor(ACCOUNTS.employee.email);
  other = await cookieFor("client2@app-deskflow.fr");
  agent = await cookieFor(ACCOUNTS.agent.email);
});

describe("POST /api/tickets", () => {
  it("crée le ticket, calcule l'échéance SLA et enregistre l'historique", async () => {
    const before = Date.now();
    const response = await post(employee, newTicket);
    expect(response.status).toBe(201);
    const { ticket } = await response.json();
    expect(ticket).toMatchObject({ title: newTicket.title, priority: "HAUTE", status: "NOUVEAU", assigneeId: null });

    const delay = new Date(ticket.slaDueAt).getTime() - new Date(ticket.createdAt).getTime();
    expect(delay).toBe(SLA.HAUTE.resolveMinutes * 60_000);
    expect(new Date(ticket.createdAt).getTime()).toBeGreaterThanOrEqual(before - 1000);

    const history = await db.select().from(ticketHistory).where(eq(ticketHistory.ticketId, ticket.id));
    expect(history).toEqual([expect.objectContaining({ fromStatus: null, toStatus: "NOUVEAU" })]);
  });

  it("attribue le ticket à l'utilisateur connecté, quoi que dise le corps", async () => {
    const response = await post(employee, { ...newTicket, requesterId: 1, status: "RESOLU" });
    const { ticket } = await response.json();
    const [me] = await db.select().from(users).where(eq(users.email, ACCOUNTS.employee.email));
    expect(ticket.requesterId).toBe(me.id);
    expect(ticket.status).toBe("NOUVEAU");
  });

  it("renvoie les erreurs par champ", async () => {
    const response = await post(employee, { title: "abc", priority: "URGENTE" });
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(Object.keys(body.fields).sort()).toEqual(["categoryId", "description", "priority", "title"]);
    expect(await db.select().from(tickets)).toHaveLength(0);
  });

  it("refuse une catégorie inexistante", async () => {
    const response = await post(employee, { ...newTicket, categoryId: 99 });
    expect(response.status).toBe(400);
    expect((await response.json()).fields).toHaveProperty("categoryId");
  });

  it("répond 401 sans session et 403 depuis un autre site", async () => {
    expect((await post(null, newTicket)).status).toBe(401);
    expect((await post(employee, newTicket, "https://evil.example")).status).toBe(403);
  });
});

describe("GET /api/tickets", () => {
  it("un demandeur ne reçoit que ses propres tickets", async () => {
    await post(employee, { ...newTicket, title: "Ticket de Client 1" });
    await post(other, { ...newTicket, title: "Ticket de Client 2" });

    const mine = await (await get(employee)).json();
    expect(mine.items.map((t: { title: string }) => t.title)).toEqual(["Ticket de Client 1"]);
    expect(mine.total).toBe(1);
    expect(mine.countsByStatus.ALL).toBe(1);

    const theirs = await (await get(other)).json();
    expect(theirs.items.map((t: { title: string }) => t.title)).toEqual(["Ticket de Client 2"]);
  });

  it("un technicien reçoit tous les tickets", async () => {
    await post(employee, newTicket);
    await post(other, newTicket);
    expect((await (await get(agent)).json()).total).toBe(2);
  });

  it("filtre par statut et compte les tickets par statut", async () => {
    await post(employee, newTicket);
    await post(employee, newTicket);
    await db.update(tickets).set({ status: "EN_COURS" }).where(eq(tickets.id, 1));

    const body = await (await get(employee, "?status=EN_COURS")).json();
    expect(body.items.map((t: { id: number }) => t.id)).toEqual([1]);
    expect(body.total).toBe(1);
    expect(body.countsByStatus).toMatchObject({ ALL: 2, NOUVEAU: 1, EN_COURS: 1, RESOLU: 0 });
  });

  it("pagine par 10, du plus récemment modifié au plus ancien", async () => {
    for (let i = 1; i <= 12; i++) await post(employee, { ...newTicket, title: `Ticket numéro ${i}` });

    const page1 = await (await get(employee)).json();
    expect(page1.items).toHaveLength(10);
    expect(page1.items[0].title).toBe("Ticket numéro 12");
    expect(page1.total).toBe(12);

    const page2 = await (await get(employee, "?page=2")).json();
    expect(page2.items.map((t: { title: string }) => t.title)).toEqual(["Ticket numéro 2", "Ticket numéro 1"]);
  });

  it("joint la catégorie et le technicien assigné", async () => {
    await post(employee, newTicket);
    const [tech] = await db.select().from(users).where(eq(users.email, ACCOUNTS.agent.email));
    await db.update(tickets).set({ assigneeId: tech.id });
    const [item] = (await (await get(employee)).json()).items;
    expect(item).toMatchObject({ category: "Logiciel", assignee: "Technicien" });
  });

  it("répond 401 sans session", async () => {
    expect((await get(null)).status).toBe(401);
  });
});
