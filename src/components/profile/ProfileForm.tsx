"use client";
// Carte « Informations personnelles » : nom et email de l'utilisateur connecté.
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, FormError, FormSuccess, TextInput } from "@/components/ui/fields";
import { sendJson } from "@/lib/http/client";

export function ProfileForm({ name: initialName, email: initialEmail }: { name: string; email: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    const result = await sendJson("/api/me", "PATCH", { name, email });
    setPending(false);
    setFields(result.ok ? {} : result.fields);
    setError(result.ok || Object.keys(result.fields).length > 0 ? null : result.error);
    if (!result.ok) return;
    setSaved(true);
    router.refresh(); // le nom du menu change aussi
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormError message={error} />
      <Field label="Nom" error={fields.name}>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} invalid={!!fields.name} autoComplete="name" required />
      </Field>
      <Field label="Adresse email" error={fields.email} hint="C'est votre identifiant de connexion.">
        <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!fields.email} autoComplete="email" required />
      </Field>
      <div className="flex items-center justify-end gap-3">
        <FormSuccess message={saved ? "Profil enregistré." : null} />
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}
