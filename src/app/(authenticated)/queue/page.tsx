// Écran 5 de la maquette : « File d'attente » des techniciens (AGENT, ADMIN).
// Tous les tickets ouverts, retards d'abord, puis par priorité, puis par
// échéance. Filtres et pagination passent par l'URL :
// ?filter=mine&category=2&page=2.
import { AlarmClock, Inbox, Pause, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PriorityChip, StatusChip } from "@/components/DomainChips";
import { PageHeader } from "@/components/layout/PageHeader";
import { AssignButton } from "@/components/tickets/AssignButton";
import { StatCard } from "@/components/tickets/StatCard";
import { AutoSubmitSelect } from "@/components/ui/AutoSubmitSelect";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { Pagination } from "@/components/ui/Pagination";
import { parseQueueQuery, QUEUE_FILTER_LABELS, QUEUE_FILTERS, type QueueQuery } from "@/domain/queue";
import { formatRemaining, slaState } from "@/domain/sla";
import { pageCount, ticketNumber } from "@/domain/ticket-input";
import { requirePageRole } from "@/lib/auth/page-guards";
import { formatDateTime } from "@/lib/format-date";
import { getQueueSummary, listCategories, listQueue, type QueueItem } from "@/lib/queue";

export const metadata: Metadata = { title: "File d'attente" };

function href(query: Partial<QueueQuery>): string {
  const params = new URLSearchParams();
  if (query.filter && query.filter !== "all") params.set("filter", query.filter);
  if (query.categoryId) params.set("category", String(query.categoryId));
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return search ? `/queue?${search}` : "/queue";
}

export default async function QueuePage({ searchParams }: PageProps<"/queue">) {
  const user = await requirePageRole("AGENT");
  const params = await searchParams;
  const query = parseQueueQuery({ filter: params.filter, category: params.category, page: params.page });
  const now = new Date();

  const [list, summary, categories] = await Promise.all([
    listQueue(query, user.id, now),
    getQueueSummary(user.id, now),
    listCategories(),
  ]);
  const pages = pageCount(list.total, list.pageSize);

  return (
    <>
      <PageHeader
        title="File d'attente"
        description="Triée par priorité puis par échéance SLA. Les tickets en retard remontent en tête."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={Inbox}
          tone="indigo"
          label="À traiter"
          value={summary.open}
          hint={`dont ${summary.unassigned} non assigné${summary.unassigned > 1 ? "s" : ""}`}
        />
        <StatCard icon={AlarmClock} tone="red" label="En retard" value={summary.late} hint="Échéance SLA dépassée" />
        <StatCard
          icon={UserRound}
          tone="violet"
          label="Assignés à moi"
          value={summary.mine}
          hint={`${summary.mineDueToday} à résoudre aujourd'hui`}
        />
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
          <FilterTabs
            label="Filtrer la file"
            tabs={QUEUE_FILTERS.map((filter) => ({
              key: filter,
              label: QUEUE_FILTER_LABELS[filter],
              href: href({ filter, categoryId: query.categoryId }),
              active: filter === query.filter,
            }))}
          />
          <CategoryFilter query={query} categories={categories} />
        </div>

        <DataTable<QueueItem>
          rows={list.items}
          rowKey={(t) => t.id}
          emptyMessage={query.filter === "all" && !query.categoryId ? "Aucun ticket à traiter." : "Aucun ticket ne correspond à ce filtre."}
          columns={[
            { key: "id", header: "N°", className: "w-20 text-slate-500", cell: (t) => ticketNumber(t.id) },
            {
              key: "title",
              header: "Ticket",
              cell: (t) => (
                <div className="min-w-48">
                  <Link
                    href={`/tickets/${t.id}`}
                    className="font-semibold text-slate-900 hover:text-indigo-600 hover:underline"
                  >
                    {t.title}
                  </Link>
                  <p className="text-xs text-slate-500">{t.category}</p>
                </div>
              ),
            },
            { key: "priority", header: "Priorité", cell: (t) => <PriorityChip priority={t.priority} /> },
            { key: "status", header: "Statut", cell: (t) => <StatusChip status={t.status} /> },
            { key: "sla", header: "Échéance SLA", cell: (t) => <SlaCell ticket={t} now={now} /> },
            {
              key: "assignee",
              header: "Technicien",
              cell: (t) =>
                t.assignee ? (
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <Avatar name={t.assignee.name} size="sm" />
                    {t.assignee.name}
                  </span>
                ) : (
                  <AssignButton ticketId={t.id} size="sm" />
                ),
            },
          ]}
        />

        <Pagination
          shown={list.items.length}
          total={list.total}
          page={query.page}
          pages={pages}
          hrefFor={(page) => href({ ...query, page })}
        />
      </Card>
    </>
  );
}

// Temps restant, retard (rouge) ou pause, comme sur la carte SLA du détail.
function SlaCell({ ticket, now }: { ticket: QueueItem; now: Date }) {
  const state = slaState(ticket, now);
  const title = `Échéance ${formatDateTime(ticket.slaDueAt)}`;
  if (state.kind === "paused") {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap text-sm text-slate-500" title="Délai suspendu : en attente du demandeur">
        <Pause className="size-3.5" aria-hidden="true" />
        En pause
      </span>
    );
  }
  if (state.kind === "done") return null;
  const tone =
    state.remainingMinutes < 0 ? "font-semibold text-red-600" : state.ratio >= 0.75 ? "text-orange-600" : "text-slate-700";
  return (
    <span className={`whitespace-nowrap text-sm ${tone}`} title={title}>
      {formatRemaining(state.remainingMinutes)}
    </span>
  );
}

// Liste déroulante « Catégorie » : un formulaire GET envoyé au changement.
// Le filtre en cours est conservé dans un champ caché.
function CategoryFilter({ query, categories }: { query: QueueQuery; categories: { id: number; name: string }[] }) {
  return (
    <form action="/queue" className="flex items-center gap-2 px-2">
      {query.filter !== "all" && <input type="hidden" name="filter" value={query.filter} />}
      <label htmlFor="category" className="text-sm text-slate-500">
        Catégorie
      </label>
      <AutoSubmitSelect
        id="category"
        name="category"
        defaultValue={query.categoryId ?? ""}
        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
      >
        <option value="">Toutes</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </AutoSubmitSelect>
    </form>
  );
}
