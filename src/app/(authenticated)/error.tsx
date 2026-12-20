"use client";
// Erreur imprévue dans un écran (ex. base injoignable) : le menu reste affiché
// et on peut réessayer. Le détail est dans les journaux du serveur ; la
// référence permet de l'y retrouver, sans rien révéler à l'utilisateur.
import { TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";

export default function ScreenError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <div role="alert" className="flex flex-col items-center gap-4 py-24 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
        <TriangleAlert className="size-7" aria-hidden="true" />
      </span>
      <h1 className="font-display text-2xl font-bold">Une erreur est survenue</h1>
      <p className="max-w-sm text-sm text-slate-500">
        L&apos;écran n&apos;a pas pu s&apos;afficher. Réessayez dans un instant.
        {digest && <span className="mt-1 block text-xs">Référence : {digest}</span>}
      </p>
      <div className="flex gap-3">
        <Button onClick={() => retry()}>Réessayer</Button>
        <ButtonLink href="/" variant="secondary">
          Retour à l&apos;accueil
        </ButtonLink>
      </div>
    </div>
  );
}
