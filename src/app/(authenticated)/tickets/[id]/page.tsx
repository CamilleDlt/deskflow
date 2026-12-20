// Écran 4 de la maquette : détail d'un ticket.
// À gauche : description, échanges et zone de réponse. À droite : échéance
// SLA, détails, historique. En haut : les changements de statut permis.
// Un ticket invisible pour l'utilisateur donne une page 404.
import { ArrowRight, CircleCheck, Lock, Pause, Plus, UserRound, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PriorityChip, StatusChip } from "@/components/DomainChips";
import { AssignButton } from "@/components/tickets/AssignButton";
import { CommentComposer } from "@/components/tickets/CommentComposer";
import { TransitionButtons } from "@/components/tickets/TransitionButtons";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { PRIORITY_LABELS } from "@/domain/priorities";
import { hasMinRole, ROLE_LABELS } from "@/domain/roles";
import { formatRemaining, slaState } from "@/domain/sla";
import { parseTicketId, ticketNumber } from "@/domain/ticket-input";
import { TICKET_STATUS_LABELS } from "@/domain/ticket-status";
import { reopenDeadline } from "@/domain/ticket-workflow";
import { requirePageUser } from "@/lib/auth/page-guards";
import { formatDateTime, formatDay, formatDayTime } from "@/lib/format-date";
import { getTicketDetail, type Person, type TicketDetail } from "@/lib/ticket-detail";

export async function generateMetadata({ params }: PageProps<"/tickets/[id]">): Promise<Metadata> {
  const id = parseTicketId((await params).id);
  return { title: id ? `Ticket ${ticketNumber(id)}` : "Ticket" };
}

export default async function TicketPage({ params }: PageProps<"/tickets/[id]">) {
  const user = await requirePageUser();
  const id = parseTicketId((await params).id);
  const now = new Date();
  const ticket = id === null ? null : await getTicketDetail(id, user, now);
  if (!ticket) notFound();

  const isRequester = ticket.requester.id === user.id;
  // Un technicien vient de la file d'attente, un demandeur de « Mes tickets ».
  const backLink =
    !isRequester && hasMinRole(user.role, "AGENT")
      ? { href: "/queue", label: "File d'attente" }
      : { href: "/tickets", label: "Mes tickets" };
  const deadline = ticket.status === "RESOLU" && ticket.resolvedAt ? reopenDeadline(ticket.resolvedAt) : null;

  return (
    <>
      <nav aria-label="Fil d'Ariane" className="mb-3 text-sm text-slate-500">
        <Link href={backLink.href} className="text-indigo-600 hover:underline">
          {backLink.label}
        </Link>
        <span aria-hidden="true"> / </span>
        <span>{ticketNumber(ticket.id)}</span>
      </nav>

      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-slate-500">{ticketNumber(ticket.id)}</span>
            <StatusChip status={ticket.status} />
            <PriorityChip priority={ticket.priority} />
            <span className="font-medium text-slate-600">{ticket.category}</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{ticket.title}</h1>
        </div>
        <div className="flex flex-wrap items-start gap-3 lg:justify-end">
          {ticket.can.assign && <AssignButton ticketId={ticket.id} />}
          <TransitionButtons ticketId={ticket.id} status={ticket.status} transitions={ticket.can.transitions} />
        </div>
      </header>

      {isRequester && deadline && (
        <p className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Ce ticket est résolu. Clôturez-le si tout fonctionne ; le problème persiste ? Vous pouvez le rouvrir
          jusqu&apos;au {formatDateTime(deadline)}.
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          <Card className="p-5 sm:p-6">
            <h2 className="mb-2 font-display text-base font-semibold">Description</h2>
            <p className="text-sm leading-relaxed whitespace-pre-line text-slate-700">{ticket.description}</p>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="font-display text-base font-semibold">Échanges</h2>
              <span className="text-sm text-slate-500">
                {ticket.comments.length} commentaire{ticket.comments.length > 1 ? "s" : ""}
              </span>
            </div>
            <ol className="mb-5 flex flex-col gap-4">
              {ticket.comments.map((comment) => (
                <li key={comment.id} className="flex gap-3">
                  <Avatar name={comment.author.name} />
                  <div
                    className={`min-w-0 flex-1 rounded-xl border px-4 py-3 ${
                      comment.internal ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-white"
                    }`}
                  >
                    <p className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                      <span className="font-semibold">{comment.author.name}</span>
                      <span className="text-xs text-slate-500">
                        {ROLE_LABELS[comment.author.role]} ·{" "}
                        <time dateTime={comment.createdAt.toISOString()} title={formatDateTime(comment.createdAt)}>
                          {formatDayTime(comment.createdAt, now)}
                        </time>
                      </span>
                      {comment.internal && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                          <Lock className="size-3" aria-hidden="true" />
                          Note interne
                        </span>
                      )}
                    </p>
                    <p className="text-sm leading-relaxed whitespace-pre-line text-slate-700">{comment.body}</p>
                  </div>
                </li>
              ))}
              {ticket.comments.length === 0 && (
                <li className="text-sm text-slate-500">Aucun échange pour l&apos;instant.</li>
              )}
            </ol>
            {ticket.can.comment ? (
              <CommentComposer ticketId={ticket.id} canWriteInternal={ticket.can.writeInternal} />
            ) : (
              <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
                Ce ticket est clôturé : il n&apos;accepte plus de messages.
              </p>
            )}
          </Card>
        </div>

        <aside aria-label="Détails du ticket" className="flex flex-col gap-4">
          <SlaCard ticket={ticket} now={now} />

          <Card className="p-5">
            <h2 className="mb-3 font-display text-base font-semibold">Détails</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
              <Detail label="Demandeur">
                <PersonName person={ticket.requester} />
              </Detail>
              <Detail label="Technicien">
                {ticket.assignee ? (
                  <PersonName person={ticket.assignee} />
                ) : (
                  <span className="text-slate-500">Non assigné</span>
                )}
              </Detail>
              <Detail label="Catégorie">{ticket.category}</Detail>
              <Detail label="Créé le">{formatDay(ticket.createdAt)}</Detail>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-display text-base font-semibold">Historique</h2>
            <ol className="flex flex-col gap-4">
              {ticket.history.map((event) => {
                const { icon: Icon, tone } = historyLook(event.fromStatus, event.toStatus, event.assignedTo !== null);
                return (
                  <li key={event.id} className="flex gap-3">
                    <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${tone}`}>
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="text-sm">
                      <p className="font-semibold">
                        {event.assignedTo
                          ? `Assigné à ${event.assignedTo.name}`
                          : event.fromStatus === null
                            ? `Ticket créé, priorité ${PRIORITY_LABELS[ticket.priority]}`
                            : `Statut : ${TICKET_STATUS_LABELS[event.fromStatus]} → ${TICKET_STATUS_LABELS[event.toStatus]}`}
                      </p>
                      <p className="text-xs text-slate-500">
                        {event.author.name} · {formatDayTime(event.createdAt, now)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>
        </aside>
      </div>
    </>
  );
}

function SlaCard({ ticket, now }: { ticket: TicketDetail; now: Date }) {
  const state = slaState(ticket, now);
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-base font-semibold">Échéance SLA</h2>
        {state.kind === "running" ? (
          <span
            className={`text-sm font-semibold ${
              state.remainingMinutes < 0 ? "text-red-600" : state.ratio >= 0.75 ? "text-orange-600" : "text-indigo-600"
            }`}
          >
            {formatRemaining(state.remainingMinutes)}
          </span>
        ) : state.kind === "paused" ? (
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500">
            <Pause className="size-3.5" aria-hidden="true" />
            En pause
          </span>
        ) : (
          <span className={`text-sm font-semibold ${state.met ? "text-green-600" : "text-red-600"}`}>
            {state.met ? "Délai respecté" : "Délai dépassé"}
          </span>
        )}
      </div>
      {state.kind !== "done" && (
        <div className="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
          <div
            className={`h-full rounded-full ${
              state.kind === "paused"
                ? "bg-slate-300"
                : state.remainingMinutes < 0
                  ? "bg-red-500"
                  : "bg-linear-to-r from-indigo-600 via-violet-600 to-orange-500"
            }`}
            style={{ width: `${Math.round(state.ratio * 100)}%` }}
          />
        </div>
      )}
      <div className="mt-3 flex justify-between gap-3 text-xs text-slate-500">
        <span>Créé {formatDayTime(ticket.createdAt, now)}</span>
        <span>
          {ticket.resolvedAt
            ? `Résolu ${formatDayTime(ticket.resolvedAt, now)}`
            : state.kind === "paused"
              ? `${formatRemaining(state.remainingMinutes)} à la reprise`
              : `Échéance ${formatDayTime(ticket.slaDueAt, now)}`}
        </span>
      </div>
      {state.kind === "paused" && (
        <p className="mt-2 text-xs text-slate-500">
          Délai suspendu : le ticket attend une réponse du demandeur.
        </p>
      )}
    </Card>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="mb-1 text-xs text-slate-500">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function PersonName({ person }: { person: Person }) {
  return (
    <span className="flex items-center gap-2">
      <Avatar name={person.name} size="sm" />
      <span className="truncate">{person.name}</span>
    </span>
  );
}

function historyLook(from: string | null, to: string, assignment: boolean): { icon: LucideIcon; tone: string } {
  if (assignment) return { icon: UserRound, tone: "bg-violet-50 text-violet-600" };
  if (from === null) return { icon: Plus, tone: "bg-indigo-50 text-indigo-600" };
  if (to === "RESOLU" || to === "CLOTURE") return { icon: CircleCheck, tone: "bg-green-50 text-green-600" };
  return { icon: ArrowRight, tone: "bg-indigo-50 text-indigo-600" };
}
