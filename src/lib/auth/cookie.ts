// Cookie de session « session_token ». Code pur : fabrique l'en-tête
// Set-Cookie et relit l'en-tête Cookie, sans dépendre de Next.js
// (utilisable dans les routes API, dans proxy.ts et dans les tests).
export const SESSION_COOKIE = "session_token";

// Secure (HTTPS uniquement) en production ; en local, le site tourne en HTTP.
function isSecure(): boolean {
  return process.env.NODE_ENV === "production";
}

// HttpOnly  : illisible par le JavaScript de la page (protège du vol par XSS).
// SameSite=Lax : non envoyé par les requêtes POST venues d'autres sites (CSRF).
function attributes(): string[] {
  const attrs = ["Path=/", "HttpOnly", "SameSite=Lax"];
  if (isSecure()) attrs.push("Secure");
  return attrs;
}

export function serializeSessionCookie(token: string, expiresAt: Date): string {
  return [`${SESSION_COOKIE}=${token}`, ...attributes(), `Expires=${expiresAt.toUTCString()}`].join("; ");
}

// Efface le cookie dans le navigateur (déconnexion).
export function serializeClearedSessionCookie(): string {
  return [`${SESSION_COOKIE}=`, ...attributes(), "Max-Age=0"].join("; ");
}

// Valeur d'un cookie dans un en-tête « Cookie: a=1; b=2 », ou null.
export function readCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) {
      const value = part.slice(index + 1).trim();
      return value === "" ? null : value;
    }
  }
  return null;
}
