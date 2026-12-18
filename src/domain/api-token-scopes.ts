// Portée d'un jeton d'accès API (page Profil, utilisé par le futur serveur MCP).
export const API_TOKEN_SCOPES = ["READ", "READ_WRITE"] as const;

export type ApiTokenScope = (typeof API_TOKEN_SCOPES)[number];

export const API_TOKEN_SCOPE_LABELS: Record<ApiTokenScope, string> = {
  READ: "Lecture seule",
  READ_WRITE: "Lecture + écriture",
};
