// POST /api/auth/login : connexion par email et mot de passe.
// Corps JSON : { email, password, altcha } (altcha = solution du captcha).
//
// Ordre des contrôles :
// 1. origine de la requête (CSRF)            → 403
// 2. champs présents                         → 400
// 3. captcha                                 → 400
// 4. limitation des tentatives (email, IP)   → 429 + Retry-After
// 5. mot de passe et compte actif            → 401, échec enregistré
// 6. session créée, réussite enregistrée     → 200 + cookie
//
// Un email inconnu, un mauvais mot de passe et un compte désactivé reçoivent
// la même réponse, dans le même temps : impossible de deviner quels emails
// ont un compte.
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { normalizeEmail } from "@/domain/login-throttle";
import { verifyCaptcha } from "@/lib/auth/captcha";
import { serializeSessionCookie } from "@/lib/auth/cookie";
import { assertSameOrigin, handleRoute, HttpError, readJsonBody } from "@/lib/auth/guards";
import { getLoginThrottle, recordLoginAttempt } from "@/lib/auth/login-throttle";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { getClientIp } from "@/lib/http/request";

const INVALID_CREDENTIALS = "Email ou mot de passe incorrect.";

// Hash factice, vérifié quand l'email est inconnu : la réponse prend alors
// le même temps (un calcul Argon2) que pour un vrai compte.
let dummyHash: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword("deskflow-mot-de-passe-factice");
  return dummyHash;
}

export const POST = handleRoute(async (request) => {
  assertSameOrigin(request);

  const body = await readJsonBody(request);
  const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) {
    throw new HttpError(400, "Email et mot de passe requis.");
  }

  if (!(await verifyCaptcha(body.altcha))) {
    throw new HttpError(400, "La vérification anti-robot a échoué. Réessayez.");
  }

  const ip = getClientIp(request.headers);
  const throttle = await getLoginThrottle(email, ip);
  if (!throttle.allowed) {
    const minutes = Math.ceil(throttle.retryAfterSeconds / 60);
    throw new HttpError(
      429,
      `Trop de tentatives. Réessayez dans ${minutes} minute${minutes > 1 ? "s" : ""}.`,
      { "Retry-After": String(throttle.retryAfterSeconds) },
    );
  }

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const passwordOk = await verifyPassword(user?.passwordHash ?? (await getDummyHash()), password);
  if (!user || !passwordOk || !user.active) {
    await recordLoginAttempt(email, ip, false);
    throw new HttpError(401, INVALID_CREDENTIALS);
  }

  await recordLoginAttempt(email, ip, true);
  const { token, expiresAt } = await createSession(user.id);
  return Response.json(
    { user: { id: user.id, name: user.name, email: user.email, role: user.role } },
    { headers: { "Set-Cookie": serializeSessionCookie(token, expiresAt) } },
  );
});
