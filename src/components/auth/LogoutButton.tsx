"use client";
// Bouton « Se déconnecter » : supprime la session côté serveur, puis
// renvoie vers la page de connexion. Icône seule dans le menu ; bouton complet
// (full) sur la page Profil.
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

export function LogoutButton({ full = false }: { full?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.replace("/login");
    router.refresh();
  }

  if (full) {
    return (
      <Button variant="danger" onClick={logout} disabled={pending}>
        <LogOut className="size-4" aria-hidden="true" />
        Se déconnecter
      </Button>
    );
  }
  return (
    <button
      type="button"
      onClick={logout}
      disabled={pending}
      title="Se déconnecter"
      className="shrink-0 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
    >
      <LogOut className="size-4" aria-hidden="true" />
      <span className="sr-only">Se déconnecter</span>
    </button>
  );
}
