"use client";
// Fenêtre « Générer un jeton », en deux temps : le formulaire, puis le jeton
// complet. Le serveur n'en garde qu'une empreinte : il ne se réaffichera pas.
import { Check, Copy, TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, FormError, INPUT, TextInput } from "@/components/ui/fields";
import { Modal } from "@/components/ui/Modal";
import { API_TOKEN_SCOPE_LABELS, API_TOKEN_SCOPES, type ApiTokenScope } from "@/domain/api-token-scopes";
import { sendJson } from "@/lib/http/client";

export function NewTokenDialog({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [scope, setScope] = useState<ApiTokenScope>("READ");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    const result = await sendJson<{ token: string }>("/api/me/tokens", "POST", { name, scope });
    setPending(false);
    if (result.ok) return setToken(result.data.token);
    setFields(result.fields);
    setError(Object.keys(result.fields).length > 0 ? null : result.error);
  }

  async function copy() {
    // Échec possible (permission refusée) : le champ reste sélectionnable.
    setCopied(await navigator.clipboard.writeText(token ?? "").then(() => true, () => false));
  }

  if (token) {
    return (
      <Modal title="Jeton généré" onClose={onClose}>
        <div className="flex flex-col gap-4">
          <p className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Copiez-le maintenant : il ne sera plus jamais affiché. Gardez-le secret, comme un mot de passe.
          </p>
          <div className="flex gap-2">
            <TextInput
              readOnly
              value={token}
              aria-label="Jeton API"
              onFocus={(e) => e.target.select()}
              className="font-mono text-xs"
            />
            <Button variant="secondary" onClick={copy}>
              {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              <span aria-live="polite">{copied ? "Copié" : "Copier"}</span>
            </Button>
          </div>
          <p className="text-xs text-slate-500">
            À envoyer dans chaque requête : <code className="font-mono">Authorization: Bearer {token.slice(0, 8)}…</code>
          </p>
          <div className="flex justify-end">
            <Button onClick={onClose}>Terminé</Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Générer un jeton" onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <FormError message={error} />
        <Field label="Nom" error={fields.name} hint="Le nom de l'outil qui l'utilisera, pour le reconnaître plus tard.">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} invalid={!!fields.name} placeholder="Assistant IA (MCP)" autoComplete="off" required />
        </Field>
        <Field label="Portée" error={fields.scope} hint="Donnez la lecture seule si l'outil n'a rien à créer ni à modifier.">
          <select value={scope} onChange={(e) => setScope(e.target.value as ApiTokenScope)} className={INPUT}>
            {API_TOKEN_SCOPES.map((s) => (
              <option key={s} value={s}>
                {API_TOKEN_SCOPE_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Génération…" : "Générer"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
