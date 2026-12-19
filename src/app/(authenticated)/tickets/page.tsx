// Écran 2 de la maquette : « Mes tickets ».
// Les tickets créés par l'utilisateur connecté, quel que soit son rôle
// (la file d'attente des techniciens est un autre écran). Filtre par statut
// et pagination passent par l'URL : ?status=EN_COURS&page=2.
import { CheckCircle2, CircleCheck, Clock, Inbox, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PriorityChip, StatusChip } from "@/components/DomainChips";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/tickets/StatCard";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { pageCount, parseTicketListQuery, ticketNumber } from "@/domain/ticket-input";
import { TICKET_STATUS_LABELS, TICKET_STATUSES, type TicketStatus } from "@/domain/ticket-status";
import { requirePageUser } from "@/lib/auth/page-guards";
import { formatDateTime, formatRelativeDate } from "@/lib/format-date";
import { getTicketSummary, listTickets, type TicketListItem } from "@/lib/tickets";

export const metadata: Metadata = { title: "Mes tickets" };

function href(status: TicketStatus | null, page = 1): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/tickets?${query}` : "/tickets";
}

export default async function MyTicketsPage({ searchParams }: PageProps<"/tickets">) {
  const user = await requirePageUser();
  const params = await searchParams;
  const query = parseTicketListQuery({
    status: params.status,
    page: params.page,
  });
  const created = typeof params.created === "string" ? Number(params.created) : null;

  const scope = { requesterId: user.id };
  const [list, summary] = await Promise.all([listTickets(scope, query), getTicketSummary(scope)]);
  const pages = pageCount(list.total, list.pageSize);
  const now = new Date();

  const tabs: { status: TicketStatus | null; label: string; count: number }[] = [
    { status: null, label: "Tous", count: list.countsByStatus.ALL },
    ...TICKET_STATUSES.map((status) => ({
      status,
      label: TICKET_STATUS_LABELS[status],
      count: list.countsByStatus[status],
    })),
  ];

  return (
    <>
      <PageHeader
        title="Mes tickets"
        description="Suivez vos demandes et leur avancement."
        actions={
          <ButtonLink href="/tickets/new">
            <Plus className="size-4" aria-hidden="true" />
            Nouveau ticket
          </ButtonLink>
        }
      />

      {created !== null && Number.isInteger(created) && (
        <p
          role="status"
          className="mb-6 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          Ticket {ticketNumber(created)} créé. Un technicien va le prendre en charge selon sa priorité.
        </p>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={Inbox} tone="indigo" label="Tickets ouverts" value={summary.open} />
        <StatCard icon={Clock} tone="amber" label="En attente de votre réponse" value={summary.waiting} />
        <StatCard icon={CircleCheck} tone="green" label="Résolus ce mois-ci" value={summary.resolvedThisMonth} />
      </div>

      <Card>
        <nav aria-label="Filtrer par statut" className="flex gap-1 overflow-x-auto px-3 py-3">
          {tabs.map((tab) => {
            const active = tab.status === query.status;
            return (
              <Link
                key={tab.label}
                href={href(tab.status)}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-linear-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-md px-1.5 text-xs ${active ? "bg-white/25" : "bg-slate-100 text-slate-500"}`}
                >
                  {tab.count}
                </span>
              </Link>
            );
          })}
        </nav>

        <DataTable<TicketListItem>
          rows={list.items}
          rowKey={(t) => t.id}
          emptyMessage={
            list.countsByStatus.ALL === 0
              ? "Vous n'avez encore créé aucun ticket."
              : "Aucun ticket avec ce statut."
          }
          columns={[
            {
              key: "id",
              header: "N°",
              className: "w-20 text-slate-500",
              cell: (t) => ticketNumber(t.id),
            },
            {
              key: "title",
              header: "Ticket",
              cell: (t) => (
                <div className="min-w-48">
                  <Link href={`/tickets/${t.id}`} className="font-semibold text-slate-900 hover:text-indigo-600 hover:underline">
                    {t.title}
                  </Link>
                  <p className="text-xs text-slate-500">{t.category}</p>
                </div>
              ),
            },
            { key: "priority", header: "Priorité", cell: (t) => <PriorityChip priority={t.priority} /> },
            { key: "status", header: "Statut", cell: (t) => <StatusChip status={t.status} /> },
            {
              key: "assignee",
              header: "Technicien",
              cell: (t) =>
                t.assignee ? (
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <Avatar name={t.assignee} size="sm" />
                    {t.assignee}
                  </span>
                ) : (
                  <span className="flex items-center gap-2 whitespace-nowrap text-slate-400">
                    <span aria-hidden="true" className="size-7 rounded-full border border-dashed border-slate-300" />
                    Non assigné
                  </span>
                ),
            },
            {
              key: "updatedAt",
              header: "Mis à jour",
              className: "whitespace-nowrap text-slate-500",
              cell: (t) => (
                <time dateTime={t.updatedAt.toISOString()} title={formatDateTime(t.updatedAt)}>
                  {formatRelativeDate(t.updatedAt, now)}
                </time>
              ),
            },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4">
          <p className="text-sm text-slate-500">
            {list.items.length} ticket{list.items.length > 1 ? "s" : ""} sur {list.total}
            {pages > 1 && ` · page ${Math.min(query.page, pages)} sur ${pages}`}
          </p>
          <div className="flex gap-2">
            <PageLink href={href(query.status, query.page - 1)} disabled={query.page <= 1}>
              Précédent
            </PageLink>
            <PageLink href={href(query.status, query.page + 1)} disabled={query.page >= pages}>
              Suivant
            </PageLink>
          </div>
        </div>
      </Card>
    </>
  );
}

function PageLink({ href, disabled, children }: { href: string; disabled: boolean; children: string }) {
  const classes = "rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold";
  if (disabled) {
    return (
      <span aria-disabled="true" className={`${classes} cursor-not-allowed text-slate-300`}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={`${classes} text-slate-800 hover:bg-slate-50`}>
      {children}
    </Link>
  );
}
