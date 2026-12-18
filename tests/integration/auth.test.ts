// Parcours complet d'authentification, sur les vraies routes et une vraie base.
import { count, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { GET as listUsers } from "@/app/api/users/route";
import { db } from "@/db";
import { loginAttempts, sessions } from "@/db/schema";
import {
  ACCOUNTS,
  makeRequest,
  passwordOf,
  resetDatabase,
  sessionCookieFrom,
  solveCaptcha,
} from "./helpers";

async function loginAs(email: string, password = passwordOf(email), ip = "203.0.113.1") {
  const body = { email, password, altcha: await solveCaptcha() };
  return login(makeRequest("/api/auth/login", { method: "POST", body, ip }), undefined);
}

async function cookieFor(email: string): Promise<string> {
  const cookie = sessionCookieFrom(await loginAs(email));
  if (!cookie) throw new Error("connexion échouée");
  return cookie;
}

const attempts = async () => (await db.select({ n: count() }).from(loginAttempts))[0].n;

beforeEach(resetDatabase);

describe("POST /api/auth/login", () => {
  it("connecte avec le bon mot de passe et pose le cookie de session", async () => {
    const response = await loginAs(ACCOUNTS.employee.email);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      user: { id: expect.any(Number), name: "Client 1", email: ACCOUNTS.employee.email, role: "EMPLOYEE" },
    });
    expect(response.headers.get("set-cookie")).toMatch(/^session_token=\w+\.\w+; Path=\/; HttpOnly; SameSite=Lax/);
    const [attempt] = await db.select().from(loginAttempts);
    expect(attempt).toMatchObject({ email: ACCOUNTS.employee.email, ip: "203.0.113.1", success: true });
  });

  it("accepte l'email sans tenir compte de la casse ni des espaces", async () => {
    const response = await loginAs("  Client1@App-DeskFlow.fr ", passwordOf(ACCOUNTS.employee.email));
    expect(response.status).toBe(200);
  });

  it("répond pareil pour un mauvais mot de passe, un email inconnu et un compte désactivé", async () => {
    const responses = [
      await loginAs(ACCOUNTS.employee.email, "mauvais"),
      await loginAs("inconnu@app-deskflow.fr", "mauvais"),
      await loginAs(ACCOUNTS.inactive.email),
    ];
    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "Email ou mot de passe incorrect." });
      expect(response.headers.get("set-cookie")).toBeNull();
    }
    expect(await attempts()).toBe(3);
  });

  it("refuse sans captcha valide, sans rien enregistrer", async () => {
    const body = { email: ACCOUNTS.employee.email, password: passwordOf(ACCOUNTS.employee.email), altcha: "faux" };
    const response = await login(makeRequest("/api/auth/login", { method: "POST", body }), undefined);
    expect(response.status).toBe(400);
    expect(await attempts()).toBe(0);
  });

  it("refuse une requête venant d'un autre site (CSRF)", async () => {
    const body = { email: ACCOUNTS.employee.email, password: "x", altcha: "x" };
    const request = makeRequest("/api/auth/login", { method: "POST", body, origin: "https://evil.example" });
    expect((await login(request, undefined)).status).toBe(403);
  });

  it("refuse un corps incomplet ou invalide", async () => {
    const empty = makeRequest("/api/auth/login", { method: "POST", body: { email: "" } });
    expect((await login(empty, undefined)).status).toBe(400);
    const notJson = new Request("http://deskflow.test/api/auth/login", {
      method: "POST",
      headers: { origin: "http://deskflow.test", host: "deskflow.test" },
      body: "pas du json",
    });
    expect((await login(notJson, undefined)).status).toBe(400);
  });
});

describe("GET /api/auth/me", () => {
  it("renvoie l'utilisateur connecté", async () => {
    const cookie = await cookieFor(ACCOUNTS.agent.email);
    const response = await me(makeRequest("/api/auth/me", { cookie }), undefined);
    expect(response.status).toBe(200);
    expect((await response.json()).user).toMatchObject({ email: ACCOUNTS.agent.email, role: "AGENT" });
  });

  it("répond 401 sans cookie ou avec un jeton faux", async () => {
    expect((await me(makeRequest("/api/auth/me"), undefined)).status).toBe(401);
    const forged = makeRequest("/api/auth/me", { cookie: "session_token=abc.def" });
    expect((await me(forged, undefined)).status).toBe(401);
  });
});

describe("POST /api/auth/logout", () => {
  it("supprime la session en base et efface le cookie", async () => {
    const cookie = await cookieFor(ACCOUNTS.employee.email);
    const response = await logout(makeRequest("/api/auth/logout", { method: "POST", cookie }), undefined);
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/^session_token=; .*Max-Age=0/);
    expect(await db.select().from(sessions)).toHaveLength(0);
    // L'ancien cookie, même conservé par un attaquant, ne sert plus à rien.
    expect((await me(makeRequest("/api/auth/me", { cookie }), undefined)).status).toBe(401);
  });

  it("répond 200 même sans session", async () => {
    expect((await logout(makeRequest("/api/auth/logout", { method: "POST" }), undefined)).status).toBe(200);
  });
});

describe("contrôle d'accès par rôle (GET /api/users, réservé ADMIN)", () => {
  it("autorise l'administrateur", async () => {
    const cookie = await cookieFor(ACCOUNTS.admin.email);
    const response = await listUsers(makeRequest("/api/users", { cookie }), undefined);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.users).toHaveLength(4);
    expect(body.users[0]).not.toHaveProperty("passwordHash");
  });

  it.each([ACCOUNTS.agent.email, ACCOUNTS.employee.email])("répond 403 à %s", async (email) => {
    const cookie = await cookieFor(email);
    expect((await listUsers(makeRequest("/api/users", { cookie }), undefined)).status).toBe(403);
  });

  it("répond 401 sans session", async () => {
    expect((await listUsers(makeRequest("/api/users"), undefined)).status).toBe(401);
  });

  it("coupe l'accès dès que le compte est désactivé", async () => {
    const cookie = await cookieFor(ACCOUNTS.admin.email);
    const { users } = await import("@/db/schema");
    await db.update(users).set({ active: false }).where(eq(users.email, ACCOUNTS.admin.email));
    expect((await listUsers(makeRequest("/api/users", { cookie }), undefined)).status).toBe(401);
  });
});
