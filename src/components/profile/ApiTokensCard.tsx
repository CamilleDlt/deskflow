"use client";
// Carte « Jetons d'accès API » : liste, création, révocation.
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { DataTable } from "@/components/ui/DataTable";
import { FormError } from "@/components/ui/fields";
import { API_TOKEN_SCOPE_LABELS, type ApiTokenScope } from "@/domain/api-token-scopes";
import { sendJson } from "@/lib/http/client";
import { NewTokenDialog } from "./NewTokenDialog";

// Dates déjà mises en forme par le serveur (heure de Paris).
export type TokenRow = { id: string; name: string; scope: ApiTokenScope; preview: string; created: string; lastUsed: string };

export function ApiTokensCard({ tokens }: { tokens: TokenRow[] }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function revoke(token: TokenRow) {
    if (!window.confirm(`Révoquer « ${token.name} » ? L'outil qui l'utilise perdra l'accès immédiatement.`)) return;
    const result = await sendJson(`/api/me/tokens/${token.id}`, "DELETE");
    setError(result.ok ? null : result.error);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader
        title="Jetons d'accès API"
        description="Ils permettent à un outil, comme l'assistant IA via le serveur MCP, d'agir avec vos droits."
        action={
          <Button variant="secondary" size="sm" onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Générer un jeton
          </Button>
        }
      />
      {error && (
        <div className="px-5 pb-4">
          <FormError message={error} />
        </div>
      )}
      <DataTable<TokenRow>
        rows={tokens}
        rowKey={(t) => t.id}
        emptyMessage="Aucun jeton. Générez-en un pour connecter un script ou un assistant."
        columns={[
          {
            key: "name",
            header: "Nom",
            cell: (t) => (
              <>
                <span className="block font-semibold">{t.name}</span>
                <span className="font-mono text-xs text-slate-500">{t.preview}</span>
              </>
            ),
          },
          {
            key: "scope",
            header: "Portée",
            cell: (t) => <Chip tone={t.scope === "READ" ? "slate" : "indigo"}>{API_TOKEN_SCOPE_LABELS[t.scope]}</Chip>,
          },
          { key: "created", header: "Créé le", className: "whitespace-nowrap", cell: (t) => t.created },
          { key: "lastUsed", header: "Dernière utilisation", className: "whitespace-nowrap", cell: (t) => t.lastUsed },
          {
            key: "revoke",
            header: "",
            className: "text-right",
            cell: (t) => (
              <Button variant="danger" size="sm" onClick={() => revoke(t)}>
                Révoquer<span className="sr-only"> {t.name}</span>
              </Button>
            ),
          },
        ]}
      />
      {creating && (
        <NewTokenDialog
          onClose={() => {
            setCreating(false);
            router.refresh();
          }}
        />
      )}
    </Card>
  );
}
