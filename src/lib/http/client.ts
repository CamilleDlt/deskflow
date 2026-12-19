// Appel JSON depuis un composant client : renvoie les données, ou le message
// d'erreur et les erreurs par champ renvoyés par l'API.
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fields: Record<string, string> };

export async function sendJson<T = unknown>(url: string, method: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (response.ok) return { ok: true, data: data as T };
    return { ok: false, error: data?.error ?? "Une erreur est survenue.", fields: data?.fields ?? {} };
  } catch {
    return { ok: false, error: "Le serveur ne répond pas. Réessayez.", fields: {} };
  }
}
