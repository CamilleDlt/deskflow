// Écran 6 de la maquette : « Tableau de bord » (ADMIN).
// Indicateurs sur les 14 derniers jours, calculés par src/domain/stats.ts.
import { AlertTriangle, ArrowRight, CircleCheck, Clock, Download } from "lucide-react";
import type { Metadata } from "next";
import { chartMonth, CreatedPerDayChart } from "@/components/dashboard/CreatedPerDayChart";
import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar } from "@/components/ui/Avatar";
import { Card, CardHeader } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { formatDuration } from "@/domain/sla";
import { PERIOD_DAYS, SLA_TARGET_PERCENT, type Dashboard } from "@/domain/stats";
import { requirePageRole } from "@/lib/auth/page-guards";
import { getDashboard } from "@/lib/stats";

export const metadata: Metadata = { title: "Tableau de bord" };

const duration = (minutes: number | null) => (minutes === null ? "–" : formatDuration(minutes));
const percent = (value: number | null) => (value === null ? "–" : `${value} %`);

export default async function DashboardPage() {
  await requirePageRole("ADMIN");
  const stats = await getDashboard();
  const maxCategory = Math.max(1, ...stats.openByCategory.map((c) => c.open));

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        description={`Vue d'ensemble du support sur les ${PERIOD_DAYS} derniers jours.`}
        actions={
          // Lien classique (pas de navigation Next.js) : le navigateur télécharge le fichier.
          <a
            href="/api/stats/export"
            download
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="size-4" aria-hidden="true" />
            Exporter CSV
          </a>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-linear-to-br from-indigo-600 to-violet-600 p-5 text-white shadow-lg shadow-indigo-500/30">
          <p className="text-sm text-indigo-100">Tickets ouverts</p>
          <p className="mt-2 font-display text-3xl font-bold">{stats.open}</p>
          <p className="mt-1 text-xs text-indigo-100">+{stats.createdSinceMonday} créés depuis lundi</p>
        </div>
        <Kpi icon={AlertTriangle} tone="bg-red-50 text-red-600" label="En retard" value={String(stats.late)}>
          dont {stats.lateCritical} critique{stats.lateCritical > 1 ? "s" : ""}
        </Kpi>
        <Kpi icon={Clock} tone="bg-indigo-50 text-indigo-600" label="Temps moyen de résolution" value={duration(stats.avgResolutionMinutes)}>
          <Trend delta={stats.avgResolutionDelta} />
        </Kpi>
        <Kpi icon={CircleCheck} tone="bg-green-50 text-green-600" label="Respect des SLA" value={percent(stats.slaPercent)}>
          Objectif {SLA_TARGET_PERCENT} %
          {stats.slaPercent !== null && stats.slaPercent < SLA_TARGET_PERCENT && (
            <span className="ml-1 font-medium text-red-600">· sous l&apos;objectif</span>
          )}
        </Kpi>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Tickets créés par jour" action={chartMonth(stats.createdPerDay)} />
          <div className="px-5 pb-5">
            <CreatedPerDayChart days={stats.createdPerDay} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Ouverts par catégorie" />
          <ul className="flex flex-col gap-4 px-5 pb-5">
            {stats.openByCategory.map((c) => (
              <li key={c.id}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="font-medium">{c.name}</span>
                  <span className="text-slate-500">{c.open}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100" aria-hidden="true">
                  <div className="h-full rounded-full bg-indigo-600" style={{ width: `${(c.open / maxCategory) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader title="Charge par technicien" description="Tickets ouverts assignés ; temps moyen et respect des SLA sur les tickets résolus de la période." />
        <DataTable<Dashboard["technicians"][number]>
          rows={stats.technicians}
          rowKey={(t) => t.id}
          emptyMessage="Aucun technicien."
          columns={[
            {
              key: "name",
              header: "Technicien",
              cell: (t) => (
                <span className="flex items-center gap-2 font-semibold">
                  <Avatar name={t.name} size="sm" />
                  {t.name}
                </span>
              ),
            },
            { key: "open", header: "Tickets ouverts", cell: (t) => t.open },
            { key: "avg", header: "Temps moyen", cell: (t) => duration(t.avgResolutionMinutes) },
            {
              key: "sla",
              header: "Respect SLA",
              cell: (t) => (
                <span className={`font-semibold ${t.slaPercent !== null && t.slaPercent < SLA_TARGET_PERCENT ? "text-red-600" : ""}`}>
                  {percent(t.slaPercent)}
                </span>
              ),
            },
          ]}
        />
      </Card>
    </>
  );
}

function Kpi({
  icon: Icon,
  tone,
  label,
  value,
  children,
}: {
  icon: typeof Clock;
  tone: string;
  label: string;
  value: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="p-5">
      <p className="flex items-center gap-3 text-sm text-slate-500">
        <span className={`flex size-8 items-center justify-center rounded-lg ${tone}`}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        {label}
      </p>
      <p className="mt-3 font-display text-3xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{children}</p>
    </Card>
  );
}

// « −1 h 05 sur 14 jours » : une baisse du temps de résolution est une bonne nouvelle.
function Trend({ delta }: { delta: number | null }) {
  if (delta === null) return <>Pas de comparaison possible</>;
  if (delta === 0) return <>Stable sur {PERIOD_DAYS} jours</>;
  return (
    <span className={delta < 0 ? "text-green-700" : "text-red-600"}>
      <ArrowRight className={`mr-0.5 inline size-3 ${delta < 0 ? "rotate-45" : "-rotate-45"}`} aria-hidden="true" />
      {delta < 0 ? "−" : "+"}
      {formatDuration(Math.abs(delta))} sur {PERIOD_DAYS} jours
    </span>
  );
}
