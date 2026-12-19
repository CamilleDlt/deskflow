"use client";
// Zone de réponse sous les échanges d'un ticket. La case « Note interne »
// n'est proposée qu'aux techniciens et administrateurs ; l'API refuse de
// toute façon une note interne venant d'un demandeur.
import { Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { COMMENT_MAX } from "@/domain/ticket-workflow";

type Props = { ticketId: number; canWriteInternal: boolean };

export function CommentComposer({ ticketId, canWriteInternal }: Props) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setPending(true);
    setError(null);
    const response = await fetch(`/api/tickets/${ticketId}/comments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body, internal }),
    }).catch(() => null);
    setPending(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => null);
      setError(data?.error ?? "Le message n'a pas pu être envoyé. Réessayez.");
      return;
    }
    setBody("");
    setInternal(false);
    router.refresh();
  }

  return (
    <form
      onSubmit={onSubmit}
      className={`overflow-hidden rounded-xl border transition ${
        internal ? "border-amber-300 bg-amber-50/40" : "border-slate-200"
      } focus-within:ring-4 focus-within:ring-indigo-500/15`}
    >
      <label htmlFor="comment" className="sr-only">
        Votre réponse
      </label>
      <textarea
        id="comment"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        maxLength={COMMENT_MAX}
        placeholder={internal ? "Écrire une note pour l'équipe…" : "Écrire une réponse…"}
        className="block w-full resize-y bg-transparent px-4 py-3 text-sm placeholder:text-slate-400 focus:outline-none"
      />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-4 py-3">
        {canWriteInternal ? (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={internal}
              onChange={(e) => setInternal(e.target.checked)}
              className="size-4 rounded border-slate-300 accent-amber-500"
            />
            Note interne (invisible pour le demandeur)
          </label>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={pending || !body.trim()}>
          <Send className="size-4" aria-hidden="true" />
          {pending ? "Envoi…" : "Envoyer"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="border-t border-red-100 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}
