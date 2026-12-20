"use client";
// Champs de formulaire (administration, profil) : libellé, champ, erreur dessous.
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";

export const INPUT =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-xs " +
  "placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 focus:outline-none " +
  "aria-invalid:border-red-400";

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
      {label}
      {children}
      {error ? (
        <span role="alert" className="text-xs font-normal text-red-600">
          {error}
        </span>
      ) : (
        hint && <span className="text-xs font-normal text-slate-500">{hint}</span>
      )}
    </label>
  );
}

export function TextInput({ invalid, className = "", ...props }: ComponentProps<"input"> & { invalid?: boolean }) {
  return <input {...props} aria-invalid={invalid || undefined} className={`${INPUT} ${className}`} />;
}

// Mot de passe avec un bouton œil (l'œil natif d'Edge est masqué).
export function PasswordInput({ label, error, hint, ...props }: Omit<ComponentProps<"input">, "type"> & { label: string; error?: string; hint?: string }) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="relative">
      <Field label={label} error={error} hint={hint}>
        <TextInput {...props} type={shown ? "text" : "password"} invalid={!!error} className="pr-11 [&::-ms-reveal]:hidden" />
      </Field>
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={`${shown ? "Masquer" : "Afficher"} : ${label.toLowerCase()}`}
        className="absolute top-8 right-2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
      >
        <Icon className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function FormSuccess({ message }: { message: string | null }) {
  return (
    <p role="status" className={message ? "flex items-center gap-2 text-sm text-green-700" : "sr-only"}>
      {message && <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />}
      {message}
    </p>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
      {message}
    </p>
  );
}
