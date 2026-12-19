"use client";
// Boutons de changement de statut, en haut du détail d'un ticket.
// Le serveur envoie la liste des transitions permises à l'utilisateur ;
// l'API revérifie tout au clic.
import { Check, Clock, Lock, Play, RotateCcw, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import type { TicketStatus } from "@/domain/ticket-status";
import { transitionLabel } from "@/domain/ticket-workflow";

function look(from: TicketStatus, to: TicketStatus): { icon: LucideIcon; variant: "primary" | "secondary" } {
  if (to === "EN_ATTENTE") return { icon: Clock, variant: "secondary" };
  if (to === "RESOLU") return { icon: Check, variant: "primary" };
  if (to === "CLOTURE") return { icon: Lock, variant: "primary" };
  if (from === "RESOLU") return { icon: RotateCcw, variant: "secondary" };
  return { icon: Play, variant: "primary" };
}

type Props = { ticketId: number; status: TicketStatus; transitions: TicketStatus[] };

export function TransitionButtons({ ticketId, status, transitions }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState<TicketStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (transitions.length === 0) return null;

  async function apply(to: TicketStatus) {
    setPending(to);
    setError(null);
    const response = await fetch(`/api/tickets/${ticketId}/transition`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ to }),
    }).catch(() => null);
    if (!response?.ok) {
      const body = await response?.json().catch(() => null);
      setError(body?.error ?? "Le statut n'a pas pu être changé. Réessayez.");
    }
    setPending(null);
    router.refresh();
  }

  // Les actions secondaires d'abord, l'action principale à droite (comme la maquette).
  const ordered = [...transitions].sort(
    (a, b) => Number(look(status, a).variant === "primary") - Number(look(status, b).variant === "primary"),
  );

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap gap-3">
        {ordered.map((to) => {
          const { icon: Icon, variant } = look(status, to);
          return (
            <Button key={to} variant={variant} disabled={pending !== null} onClick={() => apply(to)}>
              <Icon className="size-4" aria-hidden="true" />
              {pending === to ? "Un instant…" : transitionLabel(status, to)}
            </Button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
