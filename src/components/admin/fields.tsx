// Champs de formulaire de l'administration : libellé, champ, erreur dessous.
import type { ComponentProps, ReactNode } from "react";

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

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
      {message}
    </p>
  );
}
