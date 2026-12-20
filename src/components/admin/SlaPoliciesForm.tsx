"use client";
// Carte « Politiques SLA » : délais saisis comme ils s'affichent
// (« 15 min », « 1 h 30 », « 2 j »), convertis en minutes avant l'envoi.
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PriorityChip } from "@/components/DomainChips";
import { Button } from "@/components/ui/Button";
import { parseDuration } from "@/domain/admin-input";
import type { Priority } from "@/domain/priorities";
import { formatDuration } from "@/domain/sla";
import { sendJson } from "@/lib/http/client";
import { FormError, INPUT } from "@/components/ui/fields";

type Policy = { priority: Priority; takeMinutes: number; resolveMinutes: number };

export function SlaPoliciesForm({ policies }: { policies: Policy[] }) {
  const router = useRouter();
  const [values, setValues] = useState(() =>
    Object.fromEntries(
      policies.flatMap((p) => [
        [`${p.priority}.take`, formatDuration(p.takeMinutes)],
        [`${p.priority}.resolve`, formatDuration(p.resolveMinutes)],
      ]),
    ),
  );
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  function change(key: string, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setFields((current) => {
      const rest = { ...current };
      delete rest[key];
      return rest;
    });
    setSaved(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parseErrors: Record<string, string> = {};
    const minutes = (key: string) => {
      const value = parseDuration(values[key] ?? "");
      if (value === null) parseErrors[key] = "Durée non comprise (ex. 15 min, 1 h 30, 2 j).";
      return value;
    };
    const body = policies.map((p) => ({
      priority: p.priority,
      takeMinutes: minutes(`${p.priority}.take`),
      resolveMinutes: minutes(`${p.priority}.resolve`),
    }));
    if (Object.keys(parseErrors).length > 0) {
      setFields(parseErrors);
      return;
    }
    setPending(true);
    const result = await sendJson("/api/sla-policies", "PATCH", { policies: body });
    setPending(false);
    if (!result.ok) {
      setFields(result.fields);
      setError(Object.keys(result.fields).length > 0 ? null : result.error);
      return;
    }
    setError(null);
    setSaved(true);
    router.refresh();
  }

  const errors = Object.values(fields);

  return (
    <form onSubmit={submit} noValidate>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-y border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <th className="px-5 py-2.5">Priorité</th>
            <th className="px-2 py-2.5">Prise en charge</th>
            <th className="px-5 py-2.5 pl-2">Résolution</th>
          </tr>
        </thead>
        <tbody>
          {policies.map((p) => (
            <tr key={p.priority} className="border-b border-slate-100">
              <th scope="row" className="px-5 py-3 text-left font-normal">
                <PriorityChip priority={p.priority} />
              </th>
              {(["take", "resolve"] as const).map((kind) => {
                const key = `${p.priority}.${kind}`;
                return (
                  <td key={kind} className={kind === "take" ? "px-2 py-3" : "py-3 pr-5 pl-2"}>
                    <input
                      value={values[key]}
                      onChange={(e) => change(key, e.target.value)}
                      aria-label={`${kind === "take" ? "Prise en charge" : "Résolution"}, priorité ${p.priority.toLowerCase()}`}
                      aria-invalid={fields[key] ? true : undefined}
                      title={fields[key]}
                      className={`${INPUT} py-2 aria-invalid:bg-red-50`}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-col gap-3 px-5 py-4">
        <FormError message={error ?? (errors.length > 0 ? errors[0] : null)} />
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">S&apos;applique aux tickets créés ensuite.</p>
          <div className="flex items-center gap-3">
            {saved && (
              <span role="status" className="text-sm text-green-700">
                Enregistré
              </span>
            )}
            <Button type="submit" disabled={pending}>
              <Check className="size-4" aria-hidden="true" />
              {pending ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
