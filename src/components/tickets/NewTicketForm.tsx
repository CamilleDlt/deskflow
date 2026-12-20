"use client";
// Formulaire de création d'un ticket. Envoie le ticket à POST /api/tickets,
// puis revient à « Mes tickets » avec un message de confirmation.
// Catégorie et priorité sont de vrais boutons radio (clavier, lecteur
// d'écran), habillés en cartes comme dans la maquette.
import { Check, Clock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PRIORITIES, PRIORITY_HINTS, PRIORITY_LABELS, type Priority } from "@/domain/priorities";
import { formatDuration } from "@/domain/sla";
import { DESCRIPTION_MAX, TITLE_MAX, type NewTicketField } from "@/domain/ticket-input";

type Props = {
  categories: { id: number; name: string }[];
  slaPolicies: { priority: Priority; takeMinutes: number; resolveMinutes: number }[];
};

const PRIORITY_DOTS: Record<Priority, string> = {
  BASSE: "bg-slate-500",
  NORMALE: "bg-blue-600",
  HAUTE: "bg-orange-500",
  CRITIQUE: "bg-red-600",
};

const FIELD =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-xs " +
  "placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 focus:outline-none";

// Carte cliquable autour d'un bouton radio masqué.
const OPTION =
  "flex cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm transition " +
  "hover:border-slate-300 has-checked:border-indigo-500 has-checked:bg-indigo-50 has-checked:ring-2 has-checked:ring-indigo-500/20 " +
  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-indigo-600";

export function NewTicketForm({ categories, slaPolicies }: Props) {
  const router = useRouter();
  const [priority, setPriority] = useState<Priority>("NORMALE");
  const [errors, setErrors] = useState<Partial<Record<NewTicketField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const policy = slaPolicies.find((p) => p.priority === priority);

  // Un champ modifié perd son message d'erreur, sans attendre le prochain envoi.
  // (Sur un formulaire, l'événement vient du champ modifié : event.target.)
  function onFieldChange(event: FormEvent<HTMLFormElement>) {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
    const name = field.name as NewTicketField;
    if (!errors[name]) return;
    const rest = { ...errors };
    delete rest[name];
    setErrors(rest);
    if (Object.keys(rest).length === 0) setFormError(null);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setErrors({});
    setFormError(null);
    try {
      const response = await fetch("/api/tickets", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: form.get("title"),
          description: form.get("description"),
          priority: form.get("priority"),
          categoryId: form.get("categoryId"),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setErrors(body?.fields ?? {});
        setFormError(body?.error ?? "Le ticket n'a pas pu être créé. Réessayez.");
        setPending(false);
        return;
      }
      router.push(`/tickets?created=${body.ticket.id}`);
      router.refresh();
    } catch {
      setFormError("Le ticket n'a pas pu être créé. Vérifiez votre connexion et réessayez.");
      setPending(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Card className="p-5 sm:p-6">
        <form onSubmit={onSubmit} onChange={onFieldChange} noValidate className="flex flex-col gap-6">
          <Field id="title" label="Titre" error={errors.title} hint="Une phrase courte qui résume le problème.">
            <input
              id="title"
              name="title"
              maxLength={TITLE_MAX}
              placeholder="Ex. : Outlook se ferme au démarrage"
              aria-invalid={errors.title ? true : undefined}
              aria-describedby="title-hint title-error"
              className={FIELD}
            />
          </Field>

          <fieldset aria-describedby="categoryId-error">
            <Legend>Catégorie</Legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {categories.map((category) => (
                <label key={category.id} className={`${OPTION} justify-center font-semibold text-slate-700`}>
                  <input type="radio" name="categoryId" value={category.id} className="sr-only" />
                  {category.name}
                </label>
              ))}
            </div>
            <ErrorText id="categoryId-error" message={errors.categoryId} />
          </fieldset>

          <fieldset aria-describedby="priority-error">
            <Legend>Priorité</Legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PRIORITIES.map((p) => (
                <label key={p} className={`${OPTION} flex-col`}>
                  <input
                    type="radio"
                    name="priority"
                    value={p}
                    checked={priority === p}
                    onChange={() => setPriority(p)}
                    className="sr-only"
                  />
                  <span className="flex items-center gap-2 font-semibold text-slate-900">
                    <span aria-hidden="true" className={`size-2 rounded-full ${PRIORITY_DOTS[p]}`} />
                    {PRIORITY_LABELS[p]}
                  </span>
                  <span className="text-xs text-slate-500">{PRIORITY_HINTS[p]}</span>
                </label>
              ))}
            </div>
            <ErrorText id="priority-error" message={errors.priority} />
          </fieldset>

          <Field id="description" label="Description" error={errors.description}>
            <textarea
              id="description"
              name="description"
              rows={6}
              maxLength={DESCRIPTION_MAX}
              placeholder="Que se passe-t-il ? Depuis quand ? Quel message s'affiche ?"
              aria-invalid={errors.description ? true : undefined}
              aria-describedby="description-error"
              className={`${FIELD} resize-y`}
            />
          </Field>

          {formError && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-3">
            <Link
              href="/tickets"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Annuler
            </Link>
            <Button type="submit" disabled={pending}>
              <Check className="size-4" aria-hidden="true" />
              {pending ? "Création…" : "Créer le ticket"}
            </Button>
          </div>
        </form>
      </Card>

      <aside aria-label="Aide" className="flex flex-col gap-4">
        <section
          aria-live="polite"
          className="rounded-2xl bg-linear-to-br from-indigo-600 to-violet-600 p-5 text-white shadow-lg shadow-indigo-500/25"
        >
          <p className="flex items-center gap-2 text-xs font-semibold text-indigo-100">
            <Clock className="size-4" aria-hidden="true" />
            Délais prévus (SLA)
          </p>
          <p className="mt-2 font-display text-xl font-bold">Priorité {PRIORITY_LABELS[priority].toLowerCase()}</p>
          {policy && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Delay label="Prise en charge" minutes={policy.takeMinutes} />
              <Delay label="Résolution" minutes={policy.resolveMinutes} />
            </div>
          )}
          <p className="mt-4 text-xs leading-relaxed text-indigo-100">
            Échéance calculée à la création du ticket, en heures pleines (24 h sur 24).
          </p>
        </section>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">Pour un traitement rapide</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
            <li>Indiquez le message d&apos;erreur exact.</li>
            <li>Précisez depuis quand le problème existe.</li>
            <li>Réservez « Critique » à un blocage de toute une équipe.</li>
          </ul>
        </Card>
      </aside>
    </div>
  );
}

function Legend({ children }: { children: ReactNode }) {
  return (
    <legend className="mb-2 text-sm font-semibold">
      {children} <span className="text-red-600">*</span>
    </legend>
  );
}

function Field(props: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={props.id} className="mb-2 block text-sm font-semibold">
        {props.label} <span className="text-red-600">*</span>
      </label>
      {props.children}
      {props.hint && !props.error && (
        <p id={`${props.id}-hint`} className="mt-1.5 text-xs text-slate-500">
          {props.hint}
        </p>
      )}
      <ErrorText id={`${props.id}-error`} message={props.error} />
    </div>
  );
}

function ErrorText({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="mt-1.5 text-xs font-medium text-red-600">
      {message}
    </p>
  ) : null;
}

function Delay({ label, minutes }: { label: string; minutes: number }) {
  return (
    <div className="rounded-xl bg-white/15 p-3">
      <p className="text-xs text-indigo-100">{label}</p>
      <p className="font-display text-2xl font-bold">{formatDuration(minutes)}</p>
    </div>
  );
}
