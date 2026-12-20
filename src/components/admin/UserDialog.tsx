"use client";
// Fenêtre « Inviter un utilisateur » (user absent) ou « Modifier » (user présent).
// Pas d'email d'invitation : l'administrateur choisit ou génère le mot de
// passe initial et le transmet lui-même.
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PASSWORD_MIN } from "@/domain/admin-input";
import { ROLE_LABELS, ROLES, type Role } from "@/domain/roles";
import { sendJson } from "@/lib/http/client";
import { Field, FormError, INPUT, TextInput } from "@/components/ui/fields";

export type EditableUser = { id: number; name: string; email: string; role: Role; active: boolean };

type Props = { user?: EditableUser; isSelf?: boolean };

// 16 caractères sans ambiguïté (pas de 0/O, 1/l/I).
function generatePassword(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export function UserDialog({ user, isSelf = false }: Props) {
  const router = useRouter();
  const editing = user !== undefined;
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [role, setRole] = useState<Role>(user?.role ?? "EMPLOYEE");
  const [active, setActive] = useState(user?.active ?? true);
  const [password, setPassword] = useState(editing ? "" : generatePassword());
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const close = () => router.replace("/admin", { scroll: false });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    const result = editing
      ? await sendJson(`/api/users/${user.id}`, "PATCH", { name, email, role, active, password })
      : await sendJson("/api/users", "POST", { name, email, role, password });
    setPending(false);
    if (!result.ok) {
      setFields(result.fields);
      setError(Object.keys(result.fields).length > 0 ? null : result.error);
      return;
    }
    router.replace(`/admin?saved=${encodeURIComponent(editing ? `Compte de ${name} modifié.` : `Compte de ${name} créé.`)}`, { scroll: false });
    router.refresh();
  }

  return (
    <Modal title={editing ? `Modifier ${user.name}` : "Inviter un utilisateur"} onClose={close}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <FormError message={error} />
        <Field label="Nom" error={fields.name}>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} invalid={!!fields.name} autoComplete="off" required />
        </Field>
        <Field label="Email" error={fields.email}>
          <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!fields.email} autoComplete="off" required />
        </Field>
        <Field label="Rôle" error={fields.role} hint={isSelf ? "Vous ne pouvez pas changer votre propre rôle." : undefined}>
          <select value={role} onChange={(e) => setRole(e.target.value as Role)} disabled={isSelf} className={INPUT}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={editing ? "Nouveau mot de passe" : "Mot de passe initial"}
          error={fields.password}
          hint={
            editing
              ? `Laisser vide pour ne pas le changer. Un nouveau mot de passe déconnecte la personne partout et révoque ses jetons API.`
              : `Au moins ${PASSWORD_MIN} caractères. Notez-le : vous devrez le transmettre à la personne.`
          }
        >
          <div className="flex gap-2">
            <TextInput value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!fields.password} autoComplete="new-password" className="font-mono" />
            <Button type="button" variant="secondary" onClick={() => setPassword(generatePassword())} title="Générer un mot de passe">
              <RefreshCw className="size-4" aria-hidden="true" />
              <span className="sr-only">Générer un mot de passe</span>
            </Button>
          </div>
        </Field>
        {editing && (
          <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 text-sm">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} disabled={isSelf} className="mt-0.5 size-4 accent-indigo-600" />
            <span>
              <span className="font-medium">Compte actif</span>
              <span className="block text-xs text-slate-500">
                {isSelf
                  ? "Vous ne pouvez pas désactiver votre propre compte."
                  : "Décocher déconnecte immédiatement la personne, révoque ses jetons API et bloque toute nouvelle connexion."}
              </span>
            </span>
          </label>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={close}>
            Annuler
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Enregistrement…" : editing ? "Enregistrer" : "Créer le compte"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
