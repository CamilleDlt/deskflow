"use client";
// Bouton « M'assigner » (file d'attente et détail d'un ticket).
// L'API revérifie : technicien, ticket ouvert et sans technicien.
import { UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

type Props = { ticketId: number; size?: "sm" | "md"; variant?: "primary" | "secondary" };

export function AssignButton({ ticketId, size = "md", variant = "secondary" }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function assign() {
    setPending(true);
    setError(null);
    const response = await fetch(`/api/tickets/${ticketId}/assign`, { method: "POST" }).catch(() => null);
    if (!response?.ok) {
      const body = await response?.json().catch(() => null);
      setError(body?.error ?? "L'attribution a échoué. Réessayez.");
    }
    setPending(false);
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button size={size} variant={variant} disabled={pending} onClick={assign}>
        <UserPlus className="size-4" aria-hidden="true" />
        {pending ? "Un instant…" : "M'assigner"}
      </Button>
      {error && (
        <span role="alert" className="text-xs text-red-600">
          {error}
        </span>
      )}
    </span>
  );
}
