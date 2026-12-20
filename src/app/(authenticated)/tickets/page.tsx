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
import { FilterTabs } from "@/components/ui/FilterTabs";
import { Pagination } from "@/components/ui/Pagination";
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
        <div className="px-3 py-3">
          <FilterTabs
            label="Filtrer par statut"
            tabs={tabs.map((tab) => ({
              key: tab.label,
              label: tab.label,
              href: href(tab.status),
              count: tab.count,
              active: tab.status === query.status,
            }))}
          />
        </div>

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
                  <span className="flex items-center gap-2 whitespace-nowrap text-slate-500">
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

        <Pagination
          shown={list.items.length}
          total={list.total}
          page={query.page}
          pages={pages}
          hrefFor={(page) => href(query.status, page)}
        />
      </Card>
    </>
  );
}

