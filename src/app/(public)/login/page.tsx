// Écran 1 de la maquette : connexion.
// À gauche, présentation de DeskFlow (masquée sur téléphone) ; à droite, le formulaire.
import { Clock, History, Inbox, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { getCurrentUser } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/http/request";

export const metadata: Metadata = { title: "Connexion" };

const FEATURES = [
  { icon: Clock, text: "Délais SLA calculés et visibles sur chaque ticket" },
  { icon: History, text: "Historique complet de chaque changement de statut" },
  { icon: Sparkles, text: "Assistant IA connecté à la documentation (bientôt)" },
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const redirectTo = safeRedirectPath(typeof next === "string" ? next : null);

  // Déjà connecté : inutile d'afficher le formulaire.
  if (await getCurrentUser()) redirect(redirectTo);

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-linear-to-br from-indigo-900 via-indigo-600 to-violet-600 p-10 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl border border-white/25 bg-white/15">
            <Inbox className="size-5" aria-hidden="true" />
          </span>
          <span className="font-display text-xl font-bold tracking-tight">DeskFlow</span>
        </div>

        <div className="max-w-md">
          <h1 className="font-display text-5xl leading-tight font-bold tracking-tight">
            Le support interne, simple et suivi.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-indigo-100">
            Déclarez un incident en une minute, suivez son traitement et respectez les délais de
            résolution.
          </p>
          <ul className="mt-8 flex flex-col gap-3">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-indigo-50">
                <span className="flex size-7 items-center justify-center rounded-lg bg-white/15">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-indigo-200">Projet démo · Next.js, PostgreSQL, Docker</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-xl bg-linear-to-br from-indigo-600 to-violet-600 text-white">
              <Inbox className="size-5" aria-hidden="true" />
            </span>
            <span className="font-display text-xl font-bold tracking-tight">DeskFlow</span>
          </div>
          <h2 className="font-display text-3xl font-bold tracking-tight">Connexion</h2>
          <p className="mt-2 text-sm text-slate-500">
            Accédez à votre espace avec votre compte professionnel.
          </p>
          <LoginForm redirectTo={redirectTo} />
        </div>
      </section>
    </div>
  );
}
