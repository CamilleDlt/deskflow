// Page 404 de toute l'application (adresse inconnue, ou ticket qu'on n'a pas
// le droit de voir : les deux cas reçoivent volontairement la même page).
import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Page introuvable" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
        <SearchX className="size-7" aria-hidden="true" />
      </span>
      <h1 className="font-display text-2xl font-bold">Page introuvable</h1>
      <p className="max-w-sm text-sm text-slate-500">
        Cette page n&apos;existe pas, ou vous n&apos;avez pas accès à ce ticket.
      </p>
      <ButtonLink href="/tickets">Retour à mes tickets</ButtonLink>
    </main>
  );
}
