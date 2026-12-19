// Administration sur les vraies routes. Critère de l'incrément 6 :
// un compte désactivé ne peut plus se connecter et ses sessions sont supprimées.
import { count, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { GET as me } from "@/app/api/auth/me/route";
import { DELETE as deleteCategory, PATCH as renameCategory } from "@/app/api/categories/[id]/route";
import { GET as listCategories, POST as createCategory } from "@/app/api/categories/route";
import { GET as getSla, PATCH as patchSla } from "@/app/api/sla-policies/route";
import { POST as createTicket } from "@/app/api/tickets/route";
import { PATCH as patchUser } from "@/app/api/users/[id]/route";
import { GET as listUsers, POST as createUser } from "@/app/api/users/route";
import { db } from "@/db";
import { sessions, tickets, users } from "@/db/schema";
import { ACCOUNTS, makeRequest, passwordOf, resetDatabase, sessionCookie, solveCaptcha } from "./helpers";

let admin: string, agent: string, employee: string;
let adminId: number, employeeId: number;

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });
const userId = async (email: string) => (await db.select().from(users).where(eq(users.email, email)))[0].id;
const sessionsOf = async (id: number) => (await db.select({ n: count() }).from(sessions).where(eq(sessions.userId, id)))[0].n;

const loginAs = async (email: string, password = passwordOf(email)) =>
  login(makeRequest("/api/auth/login", { method: "POST", body: { email, password, altcha: await solveCaptcha() } }), undefined);
const patch = (cookie: string, id: number, body: unknown) =>
  patchUser(makeRequest(`/api/users/${id}`, { method: "PATCH", cookie, body }), ctx(id));

beforeEach(async () => {
  await resetDatabase();
  [admin, agent, employee] = await Promise.all(
    [ACCOUNTS.admin, ACCOUNTS.agent, ACCOUNTS.employee].map((a) => sessionCookie(a.email)),
  );
  adminId = await userId(ACCOUNTS.admin.email);
  employeeId = await userId(ACCOUNTS.employee.email);
});

describe("accès réservé aux administrateurs", () => {
  it.each([
    ["GET /api/users", (c: string | null) => listUsers(makeRequest("/api/users", { cookie: c }), undefined)],
    ["GET /api/sla-policies", (c: string | null) => getSla(makeRequest("/api/sla-policies", { cookie: c }), undefined)],
    ["POST /api/categories", (c: string | null) => createCategory(makeRequest("/api/categories", { method: "POST", cookie: c, body: { name: "Téléphonie" } }), undefined)],
    ["PATCH /api/users/:id", (c: string | null) => patchUser(makeRequest("/api/users/1", { method: "PATCH", cookie: c, body: { active: false } }), ctx(1))],
  ])("%s : 401 sans session, 403 pour un technicien", async (_, call) => {
    expect((await call(null)).status).toBe(401);
    expect((await call(agent)).status).toBe(403);
    expect((await call(employee)).status).toBe(403);
  });
});

describe("comptes", () => {
  it("crée un compte qui peut ensuite se connecter", async () => {
    const body = { name: "Léa Moreau", email: "Lea.Moreau@app-deskflow.fr", role: "AGENT", password: "mot-de-passe-lea" };
    const response = await createUser(makeRequest("/api/users", { method: "POST", cookie: admin, body }), undefined);
    expect(response.status).toBe(201);
    const { user } = await response.json();
    expect(user).toMatchObject({ name: "Léa Moreau", email: "lea.moreau@app-deskflow.fr", role: "AGENT", active: true });
    expect(user.passwordHash).toBeUndefined();
    expect((await loginAs("lea.moreau@app-deskflow.fr", "mot-de-passe-lea")).status).toBe(200);
  });

  it("refuse un email déjà pris (409) et une saisie invalide (400)", async () => {
    const taken = { name: "Doublon", email: ACCOUNTS.employee.email, role: "EMPLOYEE", password: "un-mot-de-passe" };
    const conflict = await createUser(makeRequest("/api/users", { method: "POST", cookie: admin, body: taken }), undefined);
    expect(conflict.status).toBe(409);
    expect((await conflict.json()).fields.email).toMatch(/existe déjà/);

    const bad = await createUser(makeRequest("/api/users", { method: "POST", cookie: admin, body: { name: "X", email: "x", role: "ROOT", password: "court" } }), undefined);
    expect(bad.status).toBe(400);
    expect(Object.keys((await bad.json()).fields).sort()).toEqual(["email", "name", "password", "role"]);
  });

  it("désactiver un compte supprime ses sessions et bloque la connexion", async () => {
    expect(await sessionsOf(employeeId)).toBe(1);
    const response = await patch(admin, employeeId, { active: false });
    expect(response.status).toBe(200);
    expect((await response.json()).user.active).toBe(false);

    expect(await sessionsOf(employeeId)).toBe(0);
    expect((await me(makeRequest("/api/auth/me", { cookie: employee }), undefined)).status).toBe(401);
    expect((await loginAs(ACCOUNTS.employee.email)).status).toBe(401);

    // Réactivé : il peut de nouveau se connecter.
    await patch(admin, employeeId, { active: true });
    expect((await loginAs(ACCOUNTS.employee.email)).status).toBe(200);
  });

  it("changer de rôle s'applique tout de suite, sans déconnecter", async () => {
    await patch(admin, employeeId, { role: "AGENT" });
    const response = await me(makeRequest("/api/auth/me", { cookie: employee }), undefined);
    expect((await response.json()).user.role).toBe("AGENT");
  });

  it("un nouveau mot de passe remplace l'ancien et déconnecte partout", async () => {
    await patch(admin, employeeId, { password: "nouveau-mot-de-passe" });
    expect(await sessionsOf(employeeId)).toBe(0);
    expect((await loginAs(ACCOUNTS.employee.email)).status).toBe(401);
    expect((await loginAs(ACCOUNTS.employee.email, "nouveau-mot-de-passe")).status).toBe(200);
  });

  it("un administrateur ne peut ni se désactiver ni se rétrograder (409)", async () => {
    expect((await patch(admin, adminId, { active: false })).status).toBe(409);
    expect((await patch(admin, adminId, { role: "AGENT" })).status).toBe(409);
    expect((await patch(admin, adminId, { name: "Admin principal" })).status).toBe(200);
  });

  it("404 pour un compte inconnu ; 409 pour un email pris ; 403 depuis un autre site", async () => {
    expect((await patch(admin, 99999, { name: "Personne" })).status).toBe(404);
    expect((await patch(admin, employeeId, { email: ACCOUNTS.agent.email })).status).toBe(409);
    const foreign = makeRequest(`/api/users/${employeeId}`, { method: "PATCH", cookie: admin, body: { active: false }, origin: "https://evil.example" });
    expect((await patchUser(foreign, ctx(employeeId))).status).toBe(403);
  });
});

describe("catégories", () => {
  it("ajoute, renomme et supprime une catégorie inutilisée", async () => {
    const created = await createCategory(makeRequest("/api/categories", { method: "POST", cookie: admin, body: { name: "Téléphonie" } }), undefined);
    expect(created.status).toBe(201);
    const { category } = await created.json();

    const renamed = await renameCategory(makeRequest(`/api/categories/${category.id}`, { method: "PATCH", cookie: admin, body: { name: "Téléphonie fixe" } }), ctx(category.id));
    expect((await renamed.json()).category.name).toBe("Téléphonie fixe");

    expect((await deleteCategory(makeRequest(`/api/categories/${category.id}`, { method: "DELETE", cookie: admin }), ctx(category.id))).status).toBe(204);
    const list = await (await listCategories(makeRequest("/api/categories", { cookie: admin }), undefined)).json();
    expect(list.categories.map((c: { name: string }) => c.name)).toEqual(["Matériel", "Logiciel", "Accès", "Réseau"]);
  });

  it("refuse un doublon (409) et la suppression d'une catégorie utilisée (409)", async () => {
    const duplicate = await createCategory(makeRequest("/api/categories", { method: "POST", cookie: admin, body: { name: "Réseau" } }), undefined);
    expect(duplicate.status).toBe(409);

    const ticket = { title: "Imprimante en panne", description: "Plus rien ne sort de l'imprimante.", priority: "NORMALE", categoryId: 1 };
    await createTicket(makeRequest("/api/tickets", { method: "POST", cookie: employee, body: ticket }), undefined);
    const refused = await deleteCategory(makeRequest("/api/categories/1", { method: "DELETE", cookie: admin }), ctx(1));
    expect(refused.status).toBe(409);
    expect((await refused.json()).error).toMatch(/1 ticket/);
  });

  it("compte les tickets ouverts pour l'admin ; un demandeur ne voit que les noms", async () => {
    const ticket = { title: "Imprimante en panne", description: "Plus rien ne sort de l'imprimante.", priority: "NORMALE", categoryId: 1 };
    await createTicket(makeRequest("/api/tickets", { method: "POST", cookie: employee, body: ticket }), undefined);
    const forAdmin = await (await listCategories(makeRequest("/api/categories", { cookie: admin }), undefined)).json();
    expect(forAdmin.categories[0]).toEqual({ id: 1, name: "Matériel", open: 1, total: 1 });
    const forEmployee = await (await listCategories(makeRequest("/api/categories", { cookie: employee }), undefined)).json();
    expect(forEmployee.categories[0]).toEqual({ id: 1, name: "Matériel" });
  });
});

describe("politiques SLA", () => {
  const policies = [
    { priority: "CRITIQUE", takeMinutes: 30, resolveMinutes: 120 },
    { priority: "HAUTE", takeMinutes: 60, resolveMinutes: 480 },
    { priority: "NORMALE", takeMinutes: 240, resolveMinutes: 2880 },
    { priority: "BASSE", takeMinutes: 480, resolveMinutes: 7200 },
  ];

  it("enregistre les délais ; les nouveaux tickets les utilisent", async () => {
    const response = await patchSla(makeRequest("/api/sla-policies", { method: "PATCH", cookie: admin, body: { policies } }), undefined);
    expect(response.status).toBe(200);
    expect((await response.json()).policies[0]).toEqual({ priority: "CRITIQUE", takeMinutes: 30, resolveMinutes: 120 });

    const body = { title: "Serveur arrêté", description: "Plus personne n'accède aux fichiers.", priority: "CRITIQUE", categoryId: 4 };
    const { ticket } = await (await createTicket(makeRequest("/api/tickets", { method: "POST", cookie: employee, body }), undefined)).json();
    const [row] = await db.select().from(tickets).where(eq(tickets.id, ticket.id));
    expect(row.slaDueAt.getTime() - row.createdAt.getTime()).toBe(120 * 60_000);
  });

  it("refuse des délais incohérents (400) sans rien changer", async () => {
    const bad = policies.map((p) => (p.priority === "HAUTE" ? { ...p, takeMinutes: 600 } : p));
    const response = await patchSla(makeRequest("/api/sla-policies", { method: "PATCH", cookie: admin, body: { policies: bad } }), undefined);
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).fields)).toEqual(["HAUTE.take"]);
    const current = await (await getSla(makeRequest("/api/sla-policies", { cookie: admin }), undefined)).json();
    expect(current.policies[0]).toEqual({ priority: "CRITIQUE", takeMinutes: 15, resolveMinutes: 240 });
  });
});
