// POST /api/me/password : changer son mot de passe { currentPassword, newPassword }.
// Le mot de passe actuel est exigé : une session laissée ouverte ne suffit pas
// à voler le compte. Les essais ratés comptent comme des échecs de connexion
// (5 en 15 minutes, puis 429). Les autres sessions sont supprimées.
import { validatePasswordChange } from "@/domain/profile-input";
import { assertSameOrigin, handleRoute, HttpError, readJsonBody, requireSession } from "@/lib/auth/guards";
import { getLoginThrottle, recordLoginAttempt } from "@/lib/auth/login-throttle";
import { getClientIp } from "@/lib/http/request";
import { invalid } from "@/lib/http/responses";
import { changeOwnPassword, checkCurrentPassword } from "@/lib/profile";

export const POST = handleRoute(async (request) => {
  assertSameOrigin(request);
  const session = await requireSession(request);
  const result = validatePasswordChange(await readJsonBody(request));
  if (!result.ok) return invalid(result.fields);

  const { id, email } = session.user;
  const ip = getClientIp(request.headers);
  const throttle = await getLoginThrottle(email, ip);
  if (!throttle.allowed) {
    const minutes = Math.ceil(throttle.retryAfterSeconds / 60);
    throw new HttpError(429, `Trop de tentatives. Réessayez dans ${minutes} minute${minutes > 1 ? "s" : ""}.`, {
      "Retry-After": String(throttle.retryAfterSeconds),
    });
  }

  if (!(await checkCurrentPassword(id, result.value.currentPassword))) {
    await recordLoginAttempt(email, ip, false);
    return invalid({ currentPassword: "Mot de passe actuel incorrect." });
  }
  await recordLoginAttempt(email, ip, true);
  await changeOwnPassword(session, result.value.newPassword);
  return Response.json({ ok: true });
});
