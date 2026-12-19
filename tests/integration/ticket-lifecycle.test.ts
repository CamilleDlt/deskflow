// Détail et cycle de vie d'un ticket, sur les vraies routes et une vraie base.
// Critères de l'incrément 4 : toute transition interdite est refusée par
// l'API, et une note interne n'apparaît jamais côté demandeur.
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as createTicket } from "@/app/api/tickets/route";
import { GET as detail } from "@/app/api/tickets/[id]/route";
import { POST as comment } from "@/app/api/tickets/[id]/comments/route";
import { POST as transition } from "@/app/api/tickets/[id]/transition/route";
import { db } from "@/db";
import { ticketHistory, tickets, users } from "@/db/schema";
import { ACCOUNTS, makeRequest, resetDatabase, sessionCookie } from "./helpers";

let employee: string, other: string, agent: string, admin: string;
let ticketId: number;

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

const get = (cookie: string | null, id: number | string = ticketId) =>
  detail(makeRequest(`/api/tickets/${id}`, { cookie }), ctx(id));
const move = (cookie: string, to: string, id: number | string = ticketId) =>
  transition(makeRequest(`/api/tickets/${id}/transition`, { method: "POST", cookie, body: { to } }), ctx(id));
const say = (cookie: string, body: string, internal = false, id: number | string = ticketId) =>
  comment(makeRequest(`/api/tickets/${id}/comments`, { method: "POST", cookie, body: { body, internal } }), ctx(id));

async function ticketRow() {
  const [row] = await db.select().from(tickets).where(eq(tickets.id, ticketId));
  return row;
}

beforeEach(async () => {
  await resetDatabase();
  [employee, other, agent, admin] = await Promise.all(
    [ACCOUNTS.employee, ACCOUNTS.other, ACCOUNTS.agent, ACCOUNTS.admin].map((a) => sessionCookie(a.email)),
  );
  const response = await createTicket(
    makeRequest("/api/tickets", {
      method: "POST",
      cookie: employee,
      body: {
        title: "Imprimante du 2e étage hors ligne",
        description: "Le voyant réseau est éteint depuis ce matin.",
        priority: "HAUTE",
        categoryId: 1,
      },
    }),
    undefined,
  );
  ticketId = (await response.json()).ticket.id;
});

describe("GET /api/tickets/:id", () => {
  it("le demandeur voit son ticket et les actions permises", async () => {
    const response = await get(employee);
    expect(response.status).toBe(200);
    const { ticket } = await response.json();
    expect(ticket).toMatchObject({
      title: "Imprimante du 2e étage hors ligne",
      status: "NOUVEAU",
      category: "Matériel",
      requester: { name: "Client 1" },
      assignee: null,
      can: { transitions: [], comment: true, writeInternal: false },
    });
    expect(ticket.history).toEqual([expect.objectContaining({ fromStatus: null, toStatus: "NOUVEAU" })]);
  });

  it("répond 404 à un autre demandeur, comme pour un ticket inexistant", async () => {
    expect((await get(other)).status).toBe(404);
    expect((await get(employee, 9999)).status).toBe(404);
    expect((await get(employee, "abc")).status).toBe(404);
  });

  it("un technicien voit le ticket et peut le prendre en charge", async () => {
    const { ticket } = await (await get(agent)).json();
    expect(ticket.can).toEqual({ transitions: ["EN_COURS"], assign: true, comment: true, writeInternal: true });
  });

  it("répond 401 sans session", async () => {
    expect((await get(null)).status).toBe(401);
  });
});

describe("notes internes", () => {
  it("n'apparaissent jamais côté demandeur", async () => {
    await say(employee, "C'est assez urgent.");
    await say(agent, "Je passe dans 10 minutes.");
    await say(agent, "Port 14 du switch désactivé.", true);

    const forEmployee = (await (await get(employee)).json()).ticket.comments;
    expect(forEmployee.map((c: { body: string }) => c.body)).toEqual(["C'est assez urgent.", "Je passe dans 10 minutes."]);
    expect(JSON.stringify(forEmployee)).not.toContain("Port 14");

    const forAgent = (await (await get(agent)).json()).ticket.comments;
    expect(forAgent).toHaveLength(3);
    expect(forAgent[2]).toMatchObject({ internal: true, author: { name: "Technicien", role: "AGENT" } });
  });

  it("un demandeur ne peut pas en écrire (403)", async () => {
    expect((await say(employee, "Note cachée", true)).status).toBe(403);
  });
});

describe("POST /api/tickets/:id/comments", () => {
  it("refuse un message vide (400), un ticket d'un autre (404), un autre site (403)", async () => {
    expect((await say(employee, "   ")).status).toBe(400);
    expect((await say(other, "Bonjour")).status).toBe(404);
    const foreign = makeRequest(`/api/tickets/${ticketId}/comments`, {
      method: "POST",
      cookie: employee,
      body: { body: "Bonjour" },
      origin: "https://evil.example",
    });
    expect((await comment(foreign, ctx(ticketId))).status).toBe(403);
  });

  it("la réponse du demandeur relance un ticket en attente", async () => {
    await move(agent, "EN_COURS");
    await move(agent, "EN_ATTENTE");
    const response = await say(employee, "Voici le message d'erreur exact.");
    expect(response.status).toBe(201);
    expect((await response.json()).status).toBe("EN_COURS");
    expect((await ticketRow()).status).toBe("EN_COURS");
  });

  it("une note interne ne relance pas le ticket", async () => {
    await move(agent, "EN_COURS");
    await move(agent, "EN_ATTENTE");
    await say(agent, "Toujours en attente du demandeur.", true);
    expect((await ticketRow()).status).toBe("EN_ATTENTE");
  });
});

describe("POST /api/tickets/:id/transition", () => {
  it("cycle complet : prise en charge, attente, résolution, clôture par le demandeur", async () => {
    const take = await move(agent, "EN_COURS");
    expect(take.status).toBe(200);
    const [tech] = await db.select().from(users).where(eq(users.email, ACCOUNTS.agent.email));
    expect(await ticketRow()).toMatchObject({ status: "EN_COURS", assigneeId: tech.id });

    expect((await move(agent, "EN_ATTENTE")).status).toBe(200);
    expect((await move(agent, "EN_COURS")).status).toBe(200);
    expect((await move(agent, "RESOLU")).status).toBe(200);
    expect((await ticketRow()).resolvedAt).toBeInstanceOf(Date);

    expect((await move(employee, "CLOTURE")).status).toBe(200);
    const history = await db.select().from(ticketHistory).where(eq(ticketHistory.ticketId, ticketId));
    expect(history.map((h) => `${h.fromStatus}→${h.toStatus}`)).toEqual([
      "null→NOUVEAU",
      "NOUVEAU→NOUVEAU", // attribution au technicien qui prend en charge
      "NOUVEAU→EN_COURS",
      "EN_COURS→EN_ATTENTE",
      "EN_ATTENTE→EN_COURS",
      "EN_COURS→RESOLU",
      "RESOLU→CLOTURE",
    ]);
  });

  it("refuse une transition qui n'existe pas (409), même à un admin", async () => {
    const response = await move(admin, "RESOLU");
    expect(response.status).toBe(409);
    expect((await ticketRow()).status).toBe("NOUVEAU");
  });

  it("refuse au demandeur le travail du technicien (403)", async () => {
    expect((await move(employee, "EN_COURS")).status).toBe(403);
  });

  it("seul le demandeur (ou un admin) clôture (403 pour le technicien)", async () => {
    await move(agent, "EN_COURS");
    await move(agent, "RESOLU");
    expect((await move(agent, "CLOTURE")).status).toBe(403);
  });

  it("rouvre un ticket résolu sous 7 jours, plus après", async () => {
    await move(agent, "EN_COURS");
    await move(agent, "RESOLU");
    expect((await move(employee, "EN_COURS")).status).toBe(200);
    expect((await ticketRow()).resolvedAt).toBeNull();

    await move(agent, "RESOLU");
    await db
      .update(tickets)
      .set({ resolvedAt: new Date(Date.now() - 8 * 86_400_000) })
      .where(eq(tickets.id, ticketId));
    const late = await move(employee, "EN_COURS");
    expect(late.status).toBe(409);
    expect((await late.json()).error).toMatch(/7 jours/);
  });

  it("un ticket clôturé est figé : plus de transition ni de message", async () => {
    await move(agent, "EN_COURS");
    await move(agent, "RESOLU");
    await move(employee, "CLOTURE");
    expect((await move(admin, "EN_COURS")).status).toBe(409);
    expect((await say(employee, "Encore une question")).status).toBe(409);
  });

  it("refuse un statut inconnu (400) et un ticket d'un autre (404)", async () => {
    expect((await move(agent, "ARCHIVE")).status).toBe(400);
    expect((await move(other, "CLOTURE")).status).toBe(404);
  });
});
