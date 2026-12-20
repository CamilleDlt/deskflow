"use client";
// Carte « Mot de passe » : l'actuel est demandé, les autres appareils sont
// déconnectés après le changement.
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { FormError, FormSuccess, PasswordInput } from "@/components/ui/fields";
import { PASSWORD_MIN } from "@/domain/admin-input";
import { sendJson } from "@/lib/http/client";

export function PasswordForm() {
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    const result = await sendJson("/api/me/password", "POST", { currentPassword, newPassword });
    setPending(false);
    setFields(result.ok ? {} : result.fields);
    setError(result.ok || Object.keys(result.fields).length > 0 ? null : result.error);
    if (!result.ok) return;
    setCurrent("");
    setNew("");
    setSaved(true);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormError message={error} />
      <PasswordInput
        label="Mot de passe actuel"
        value={currentPassword}
        onChange={(e) => setCurrent(e.target.value)}
        error={fields.currentPassword}
        autoComplete="current-password"
        required
      />
      <PasswordInput
        label="Nouveau mot de passe"
        value={newPassword}
        onChange={(e) => setNew(e.target.value)}
        error={fields.newPassword}
        hint={`Au moins ${PASSWORD_MIN} caractères. Vos autres appareils seront déconnectés.`}
        autoComplete="new-password"
        required
      />
      <div className="flex items-center justify-end gap-3">
        <FormSuccess message={saved ? "Mot de passe changé." : null} />
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Changer le mot de passe"}
        </Button>
      </div>
    </form>
  );
}
