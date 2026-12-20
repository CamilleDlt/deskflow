// Profil et jetons API sur les vraies routes. Critère de l'incrément 7 :
// un jeton API permet d'appeler GET /api/tickets avec Authorization: Bearer.
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { GET as me } from "@/app/api/auth/me/route";
import { POST as changePassword } from "@/app/api/me/password/route";
import { PATCH as patchMe } from "@/app/api/me/route";
import { DELETE as revoke } from "@/app/api/me/tokens/[id]/route";
import { GET as listTokens, POST as createToken } from "@/app/api/me/tokens/route";
import { GET as getQueue } from "@/app/api/queue/route";
import { GET as listTickets, POST as createTicket } from "@/app/api/tickets/route";
import { PATCH as patchUser } from "@/app/api/users/[id]/route";
import { GET as listUsers, POST as createUser } from "@/app/api/users/route";
import { db } from "@/db";
import { apiTokens, users } from "@/db/schema";
import { verifyApiToken } from "@/lib/auth/api-tokens";
import { ACCOUNTS, makeRequest, passwordOf, resetDatabase, sessionCookie, solveCaptcha } from "./helpers";

let admin: string, employee: string;
const email = ACCOUNTS.employee.email;
const NEW_PASSWORD = "un-nouveau-mot-de-passe";
const TICKET = { title: "Écran noir au démarrage", description: "L'écran reste noir depuis ce matin.", priority: "NORMALE", categoryId: 1 };

const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });
const userId = async (address: string) => (await db.select().from(users).where(eq(users.email, address)))[0].id;
const loginStatus = async (address: string, password: string) =>
  (await login(makeRequest("/api/auth/login", { method: "POST", body: { email: address, password, altcha: await solveCaptcha() } }), undefined)).status;
const meStatus = async (cookie: string) => (await me(makeRequest("/api/auth/me", { cookie }), undefined)).status;
const password = (cookie: string, currentPassword: string, newPassword = NEW_PASSWORD) =>
  changePassword(makeRequest("/api/me/password", { method: "POST", cookie, body: { currentPassword, newPassword } }), undefined);
const postToken = (cookie: string, scope = "READ", name = "Assistant IA") =>
  createToken(makeRequest("/api/me/tokens", { method: "POST", cookie, body: { name, scope } }), undefined);
const newToken = async (cookie: string, scope = "READ") => (await postToken(cookie, scope)).json() as Promise<{ token: string; info: { id: string } }>;
// Comme un script : ni cookie, ni en-tête Origin.
const tickets = (token: string) => listTickets(makeRequest("/api/tickets", { token, origin: null }), undefined);
const postTicket = (token: string, cookie?: string) =>
  createTicket(makeRequest("/api/tickets", { method: "POST", token, cookie, origin: null, body: TICKET }), undefined);

beforeEach(async () => {
  await resetDatabase();
  [admin, employee] = await Promise.all([ACCOUNTS.admin, ACCOUNTS.employee].map((a) => sessionCookie(a.email)));
});

describe("informations personnelles", () => {
  const patch = (body: unknown, options = {}) => patchMe(makeRequest("/api/me", { method: "PATCH", cookie: employee, body, ...options }), undefined);

  it("change le nom et l'email, jamais le rôle", async () => {
    const response = await patch({ name: "Camille", email: "Nouveau@app-deskflow.fr", role: "ADMIN" });
    expect(response.status).toBe(200);
    expect((await response.json()).user).toMatchObject({ name: "Camille", email: "nouveau@app-deskflow.fr", role: "EMPLOYEE" });
    expect(await meStatus(employee)).toBe(200);
    expect(await loginStatus("nouveau@app-deskflow.fr", passwordOf(email))).toBe(200);
  });

  it("refuse un email déjà pris, une saisie invalide, un autre site, un visiteur", async () => {
    const taken = await patch({ name: "Client", email: ACCOUNTS.other.email });
    expect(taken.status).toBe(409);
    expect((await taken.json()).fields.email).toBeDefined();
    expect((await patch({ name: "", email: "x" })).status).toBe(400);
    expect((await patch({ name: "Client", email }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await patch({ name: "Client", email }, { cookie: null })).status).toBe(401);
  });
});

describe("mot de passe", () => {
  it("change le mot de passe et déconnecte les autres appareils, pas celui-ci", async () => {
    const otherDevice = await sessionCookie(email);
    expect((await password(employee, passwordOf(email))).status).toBe(200);
    expect(await meStatus(employee)).toBe(200);
    expect(await meStatus(otherDevice)).toBe(401);
    expect(await meStatus(admin)).toBe(200);
    expect(await loginStatus(email, passwordOf(email))).toBe(401);
    expect(await loginStatus(email, NEW_PASSWORD)).toBe(200);
  });

  it("refuse un mauvais mot de passe actuel, puis bloque après 5 essais", async () => {
    for (let i = 0; i < 5; i++) {
      const response = await password(employee, "mauvais-mot-de-passe");
      expect(response.status).toBe(400);
      expect((await response.json()).fields.currentPassword).toBeDefined();
    }
    const blocked = await password(employee, passwordOf(email));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});

describe("jetons API", () => {
  it("permet d'appeler GET /api/tickets avec Authorization: Bearer", async () => {
    await createTicket(makeRequest("/api/tickets", { method: "POST", cookie: employee, body: TICKET }), undefined);
    const { token } = await newToken(employee);
    expect(token).toMatch(/^dfk_[a-z2-9]{24}\.[a-z2-9]{24}$/);
    const response = await tickets(token);
    expect(response.status).toBe(200);
    expect((await response.json()).items).toHaveLength(1);
  });

  it("n'enregistre et ne liste jamais le secret", async () => {
    const { token } = await newToken(employee);
    const secret = token.split(".")[1];
    expect(JSON.stringify(await db.select().from(apiTokens))).not.toContain(secret);
    const listed = await (await listTokens(makeRequest("/api/me/tokens", { cookie: employee }), undefined)).json();
    expect(listed.tokens).toHaveLength(1);
    expect(listed.tokens[0].lastUsedAt).toBeNull();
    expect(JSON.stringify(listed)).not.toContain(secret);
    expect(listed.tokens[0].secretHash).toBeUndefined();
  });

  it("lecture seule : lit mais n'écrit pas ; lecture + écriture : crée un ticket", async () => {
    const refused = await postTicket((await newToken(employee, "READ")).token);
    expect(refused.status).toBe(403);
    expect((await postTicket((await newToken(employee, "READ_WRITE")).token)).status).toBe(201);
  });

  it("garde les droits du propriétaire : un demandeur n'accède pas à la file", async () => {
    const { token } = await newToken(employee, "READ_WRITE");
    expect((await getQueue(makeRequest("/api/queue", { token }), undefined)).status).toBe(403);
    expect((await listUsers(makeRequest("/api/users", { token }), undefined)).status).toBe(403);
    expect((await listUsers(makeRequest("/api/users", { token: (await newToken(admin)).token }), undefined)).status).toBe(200);
  });

  it("refuse un jeton faux, même accompagné d'un cookie valide", async () => {
    const { token } = await newToken(employee);
    for (const bad of ["", "dfk_a.b", token.slice(4), `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`]) {
      expect((await tickets(bad)).status).toBe(401);
    }
    expect((await postTicket("dfk_a.b", employee)).status).toBe(401);
  });

  it("ne marche plus dès qu'il est révoqué ; on ne révoque que les siens", async () => {
    const { token, info } = await newToken(employee);
    const del = (cookie: string) => revoke(makeRequest(`/api/me/tokens/${info.id}`, { method: "DELETE", cookie }), ctx(info.id));
    expect((await del(admin)).status).toBe(404);
    expect((await tickets(token)).status).toBe(200);
    expect((await del(employee)).status).toBe(204);
    expect((await tickets(token)).status).toBe(401);
  });

  it("note la dernière utilisation, à la minute près", async () => {
    const { token } = await newToken(employee);
    const lastUsed = async () => (await db.select().from(apiTokens))[0].lastUsedAt?.toISOString();
    const at = (time: string) => new Date(`2026-12-20T${time}Z`);
    await verifyApiToken(token, at("10:00:00"));
    await verifyApiToken(token, at("10:00:30"));
    expect(await lastUsed()).toBe("2026-12-20T10:00:00.000Z");
    await verifyApiToken(token, at("10:05:00"));
    expect(await lastUsed()).toBe("2026-12-20T10:05:00.000Z");
  });

  it("ne permet aucune action sensible, même en écriture", async () => {
    const { token, info } = await newToken(admin, "READ_WRITE");
    const body = { name: "Intrus", email: "intrus@app-deskflow.fr", role: "ADMIN", password: "mot-de-passe-intrus", scope: "READ_WRITE" };
    const post = (path: string) => makeRequest(path, { method: "POST", token, cookie: admin, body });
    const responses = await Promise.all([
      createToken(post("/api/me/tokens"), undefined),
      listTokens(makeRequest("/api/me/tokens", { token }), undefined),
      revoke(makeRequest(`/api/me/tokens/${info.id}`, { method: "DELETE", token }), ctx(info.id)),
      changePassword(post("/api/me/password"), undefined),
      patchMe(makeRequest("/api/me", { method: "PATCH", token, body }), undefined),
      createUser(post("/api/users"), undefined),
      patchUser(makeRequest("/api/users/3", { method: "PATCH", token, body: { role: "ADMIN" } }), ctx(3)),
    ]);
    expect(responses.map((r) => r.status)).toEqual(Array(7).fill(403));
  });

  it("disparaît quand l'admin désactive le compte ou change son mot de passe", async () => {
    const id = await userId(email);
    const update = (body: unknown) => patchUser(makeRequest(`/api/users/${id}`, { method: "PATCH", cookie: admin, body }), ctx(id));
    const first = await newToken(employee);
    await update({ active: false });
    expect((await tickets(first.token)).status).toBe(401);
    await update({ active: true });
    expect((await tickets(first.token)).status).toBe(401);

    const second = await newToken(await sessionCookie(email));
    await update({ password: "choisi-par-ladmin" });
    expect((await tickets(second.token)).status).toBe(401);
  });

  it("valide la saisie et limite à 10 jetons par personne", async () => {
    expect((await postToken(employee, "ADMIN")).status).toBe(400);
    expect((await postToken(employee, "READ", "")).status).toBe(400);
    for (let i = 0; i < 10; i++) expect((await postToken(employee)).status).toBe(201);
    expect((await postToken(employee)).status).toBe(409);
    expect((await postToken(admin)).status).toBe(201);
  });
});
