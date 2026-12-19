// GET /api/stats/export : tickets créés sur 14 jours, en CSV (ADMIN).
// Bouton « Exporter CSV » du tableau de bord.
import { toCsv } from "@/domain/csv";
import { PRIORITY_LABELS } from "@/domain/priorities";
import { TICKET_STATUS_LABELS } from "@/domain/ticket-status";
import { handleRoute, requireRole } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/format-date";
import { listTicketsForExport } from "@/lib/stats";

export const GET = handleRoute(async (request) => {
  await requireRole(request, "ADMIN");
  const now = new Date();
  const rows = await listTicketsForExport(now);
  const date = (d: Date | null) => (d ? formatDateTime(d) : "");
  const csv = toCsv(
    ["N°", "Titre", "Catégorie", "Priorité", "Statut", "Demandeur", "Technicien", "Créé le", "Échéance SLA", "Résolu le", "Délai respecté"],
    rows.map((t) => [
      t.id,
      t.title,
      t.category,
      PRIORITY_LABELS[t.priority],
      TICKET_STATUS_LABELS[t.status],
      t.requester,
      t.assignee ?? "",
      date(t.createdAt),
      date(t.slaDueAt),
      date(t.resolvedAt),
      t.resolvedAt ? (t.resolvedAt <= t.slaDueAt ? "Oui" : "Non") : "",
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="deskflow-tickets-${now.toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
