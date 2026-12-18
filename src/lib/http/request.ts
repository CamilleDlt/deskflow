// Informations tirées d'une requête HTTP. Code pur.

// Adresse IP du client. En production, l'application n'est joignable qu'à
// travers Caddy (le port 3000 n'est pas exposé), qui remplace l'en-tête
// X-Forwarded-For par l'adresse réelle du client : on peut donc s'y fier.
// Sans Caddy (développement), l'en-tête est absent et on renvoie null.
export function getClientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || null;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Protection CSRF : une requête qui modifie des données doit venir de notre
// propre site. Le navigateur ajoute l'en-tête Origin à toute requête POST ;
// un autre site ne peut pas le falsifier. On le compare au domaine demandé.
export function isSameOrigin(request: Request): boolean {
  if (SAFE_METHODS.has(request.method)) return true;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    new URL(request.url).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Adresse de retour après connexion (?next=/tickets). On n'accepte qu'un
// chemin interne : sinon un lien piégé pourrait renvoyer vers un autre site
// après la connexion (« open redirect »).
export function safeRedirectPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return "/";
  }
  return next;
}
