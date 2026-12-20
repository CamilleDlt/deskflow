"use client";
// Carte « Catégories » : ajouter, renommer, supprimer (seulement si aucun
// ticket ne l'utilise : l'API répond 409 sinon, le message s'affiche).
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { sendJson } from "@/lib/http/client";
import { FormError, INPUT } from "@/components/ui/fields";

type Category = { id: number; name: string; open: number; total: number };

export function CategoriesPanel({ categories }: { categories: Category[] }) {
  const router = useRouter();
  // null : rien en cours ; "new" : ajout ; un id : renommage.
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function start(target: number | "new", initial = "") {
    setEditing(target);
    setName(initial);
    setError(null);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    const result =
      editing === "new"
        ? await sendJson("/api/categories", "POST", { name })
        : await sendJson(`/api/categories/${editing}`, "PATCH", { name });
    setPending(false);
    if (!result.ok) return setError(result.fields.name ?? result.error);
    setEditing(null);
    router.refresh();
  }

  async function remove(category: Category) {
    if (!window.confirm(`Supprimer la catégorie « ${category.name} » ?`)) return;
    const result = await sendJson(`/api/categories/${category.id}`, "DELETE");
    if (!result.ok) return setError(result.error);
    setError(null);
    router.refresh();
  }

  const form = (
    <form onSubmit={save} className="flex gap-2 py-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label="Nom de la catégorie"
        placeholder="Nom de la catégorie"
        autoFocus
        className={`${INPUT} py-2`}
      />
      <Button type="submit" size="sm" disabled={pending}>
        OK
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
        Annuler
      </Button>
    </form>
  );

  return (
    <div className="px-5 pb-4">
      <div className="mb-2 flex justify-end">
        {editing !== "new" && (
          <button type="button" onClick={() => start("new")} className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline">
            <Plus className="size-4" aria-hidden="true" />
            Ajouter
          </button>
        )}
      </div>
      <FormError message={error} />
      <ul className="divide-y divide-slate-100">
        {categories.map((c) =>
          editing === c.id ? (
            <li key={c.id}>{form}</li>
          ) : (
            <li key={c.id} className="group flex items-center justify-between gap-2 py-2.5 text-sm">
              <span className="font-medium">{c.name}</span>
              <span className="flex items-center gap-1">
                <span className="mr-1 text-slate-500">
                  {c.open} ouvert{c.open > 1 ? "s" : ""}
                </span>
                <IconButton label={`Renommer ${c.name}`} onClick={() => start(c.id, c.name)}>
                  <Pencil className="size-3.5" aria-hidden="true" />
                </IconButton>
                {c.total === 0 && (
                  <IconButton label={`Supprimer ${c.name}`} onClick={() => remove(c)}>
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </IconButton>
                )}
              </span>
            </li>
          ),
        )}
        {editing === "new" && <li>{form}</li>}
      </ul>
    </div>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
      {children}
    </button>
  );
}
