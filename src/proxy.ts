// proxy.ts (anciennement « middleware ») : s'exécute avant chaque page.
//
// Contrôle optimiste uniquement : il regarde si le cookie de session EXISTE,
// sans interroger la base. C'est un confort (redirection immédiate vers
// /login), pas une sécurité : la vraie vérification est faite par le layout
// (authenticated) avec getCurrentUser(), et par les gardes des routes API.
import { NextResponse, type NextRequest } from "next/server";
import { sessionExpiresAt } from "./domain/session-policy";
import { SESSION_COOKIE, serializeSessionCookie } from "./lib/auth/cookie";

// Pages accessibles sans être connecté.
const PUBLIC_PATHS = ["/login"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (!token) {
    if (isPublic) return NextResponse.next();
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }

  // Une page ne peut pas écrire de cookie pendant son rendu. Quand la session
  // est prolongée en base, c'est donc ici que la durée de vie du cookie est
  // repoussée de 7 jours, à chaque navigation (GET). Si la session n'est plus
  // valide en base, ce cookie prolongé ne sert à rien : le layout redirige.
  const response = NextResponse.next();
  if (request.method === "GET") {
    response.headers.append("Set-Cookie", serializeSessionCookie(token, sessionExpiresAt(new Date())));
  }
  return response;
}

export const config = {
  // Toutes les pages, sauf les routes API (protégées par leurs gardes),
  // les fichiers de Next.js et les fichiers statiques (favicon, images…).
  matcher: ["/((?!api|_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)"],
};
