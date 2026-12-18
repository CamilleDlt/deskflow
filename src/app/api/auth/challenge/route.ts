// GET /api/auth/challenge : défi ALTCHA (captcha) pour l'écran de connexion.
// Public : il faut pouvoir l'obtenir avant d'être connecté.
import { createCaptchaChallengeResponse } from "@/lib/auth/captcha";

export function GET(request: Request) {
  return createCaptchaChallengeResponse(request);
}
