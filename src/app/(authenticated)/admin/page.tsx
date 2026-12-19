// Écran 7 de la maquette : « Administration » (ADMIN).
// Comptes, catégories et délais SLA. Les fenêtres « Inviter » et « Modifier »
// s'ouvrent par l'URL : /admin?invite, /admin?edit=12.
import { CheckCircle2, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CategoriesPanel } from "@/components/admin/CategoriesPanel";
import { SlaPoliciesForm } from "@/components/admin/SlaPoliciesForm";
import { UserDialog } from "@/components/admin/UserDialog";
import { RoleChip } from "@/components/DomainChips";
import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { DataTable } from "@/components/ui/DataTable";
import { listCategoriesWithCounts, listSlaPolicies, listUsers, type AdminUser } from "@/lib/admin";
import { requirePageRole } from "@/lib/auth/page-guards";

export const metadata: Metadata = { title: "Administration" };

const SECTIONS = [
  { id: "utilisateurs", label: "Utilisateurs" },
  { id: "categories", label: "Catégories" },
  { id: "sla", label: "Politiques SLA" },
];

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const admin = await requirePageRole("ADMIN");
  const params = await searchParams;
  const [users, categories, policies] = await Promise.all([listUsers(), listCategoriesWithCounts(), listSlaPolicies()]);

  const editId = typeof params.edit === "string" ? Number(params.edit) : null;
  const editing = users.find((u) => u.id === editId);
  const saved = typeof params.saved === "string" ? params.saved : null;

  return (
    <>
      <PageHeader
        title="Administration"
        description="Gérez les comptes, les catégories et les délais de traitement."
        actions={
          <ButtonLink href="/admin?invite" scroll={false}>
            <Plus className="size-4" aria-hidden="true" />
            Inviter un utilisateur
          </ButtonLink>
        }
      />

      <nav aria-label="Sections" className="mb-6 flex gap-6 border-b border-slate-200 text-sm font-semibold">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="-mb-px border-b-2 border-transparent pb-3 text-slate-600 hover:border-indigo-600 hover:text-indigo-700">
            {s.label}
          </a>
        ))}
      </nav>

      {saved && (
        <p role="status" className="mb-6 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          {saved}
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <div id="utilisateurs" className="scroll-mt-6" />
          <CardHeader title="Utilisateurs" action={`${users.length} comptes`} />
          <DataTable<AdminUser>
            rows={users}
            rowKey={(u) => u.id}
            emptyMessage="Aucun compte."
            columns={[
              {
                key: "name",
                header: "Nom",
                cell: (u) => (
                  <span className="flex items-center gap-3">
                    <Avatar name={u.name} size="sm" />
                    <span>
                      <span className="block font-semibold">
                        {u.name}
                        {u.id === admin.id && <span className="ml-1.5 text-xs font-normal text-slate-500">(vous)</span>}
                      </span>
                      <span className="whitespace-nowrap text-xs text-slate-500">{u.email}</span>
                    </span>
                  </span>
                ),
              },
              { key: "role", header: "Rôle", cell: (u) => <RoleChip role={u.role} /> },
              {
                key: "active",
                header: "État",
                cell: (u) =>
                  u.active ? (
                    <Chip tone="green" dot>
                      Actif
                    </Chip>
                  ) : (
                    <Chip tone="slate" dot>
                      Désactivé
                    </Chip>
                  ),
              },
              {
                key: "edit",
                header: "",
                className: "text-right",
                cell: (u) => (
                  <Link
                    href={`/admin?edit=${u.id}`}
                    scroll={false}
                    className="inline-flex whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Modifier<span className="sr-only"> {u.name}</span>
                  </Link>
                ),
              },
            ]}
          />
        </Card>

        <div className="grid items-start gap-6 md:grid-cols-2 xl:col-span-2 xl:grid-cols-1">
          <Card>
            <div id="sla" className="scroll-mt-6" />
            <CardHeader title="Politiques SLA" />
            <SlaPoliciesForm policies={policies} />
          </Card>
          <Card>
            <div id="categories" className="scroll-mt-6" />
            <CardHeader title="Catégories" />
            <CategoriesPanel categories={categories} />
          </Card>
        </div>
      </div>

      {"invite" in params && <UserDialog />}
      {editing && <UserDialog key={editing.id} user={editing} isSelf={editing.id === admin.id} />}
    </>
  );
}
