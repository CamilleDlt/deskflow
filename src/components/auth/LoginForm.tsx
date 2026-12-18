"use client";
// Formulaire de connexion. Envoie { email, password, altcha } à
// POST /api/auth/login, puis ouvre la page demandée.
//
// Captcha : le widget ALTCHA (composant web) récupère un défi sur
// /api/auth/challenge et le résout dans le navigateur (preuve de travail,
// moins d'une seconde). Une solution ne sert qu'une fois : on en calcule
// une nouvelle à chaque tentative.
import type {} from "altcha/types/react";
import type { WidgetMethods } from "altcha/types";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";

type AltchaElement = HTMLElement & WidgetMethods;

const INPUT =
  "w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3 pl-10 text-sm shadow-xs " +
  "placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 focus:outline-none";

export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const altchaRef = useRef<AltchaElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Le widget manipule le DOM : il n'est chargé que dans le navigateur.
  useEffect(() => {
    void import("altcha").then(() => import("altcha/i18n/fr-fr"));
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const widget = altchaRef.current;
    setError(null);
    setPending(true);
    try {
      const captcha = await widget?.verify();
      if (!captcha?.payload) throw new Error("La vérification anti-robot a échoué. Réessayez.");

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
          altcha: captcha.payload,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Connexion impossible. Réessayez.");
      }
      // refresh() : les pages serveur sont recalculées avec le nouveau cookie.
      router.replace(redirectTo);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connexion impossible. Réessayez.");
      widget?.reset();
      setPending(false);
    }
  }

  return (
    // noValidate : le widget ALTCHA marque sa case « non cochée » comme invalide
    // pour la validation HTML du navigateur, ce qui bloquerait l'envoi. Le
    // captcha est résolu à l'envoi (verify()) et le serveur vérifie les champs.
    <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-5" noValidate>
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">
          Adresse email
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            placeholder="prenom.nom@app-deskflow.fr"
            className={INPUT}
          />
        </div>
      </div>

      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-semibold">
          Mot de passe
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            // pr-11 : place pour le bouton œil ; ::-ms-reveal : masque l'œil
            // natif d'Edge, qui ferait doublon.
            className={`${INPUT} pr-11 [&::-ms-reveal]:hidden`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((shown) => !shown)}
            aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            aria-pressed={showPassword}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            {showPassword ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <altcha-widget
        ref={altchaRef}
        challenge="/api/auth/challenge"
        auto="off"
        language="fr-fr"
        name="altcha"
        suppressHydrationWarning
      />

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}

      <Button type="submit" disabled={pending} className="w-full py-3">
        {pending ? "Connexion…" : "Se connecter"}
        {!pending && <ArrowRight className="size-4" aria-hidden="true" />}
      </Button>
    </form>
  );
}
