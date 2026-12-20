// Barres « Tickets créés par jour » (14 jours). Une seule série : une seule
// teinte ; aujourd'hui en violet. Chaque barre a une infobulle au survol ; un
// tableau masqué donne les valeurs aux lecteurs d'écran.
type Props = { days: { day: string; count: number }[] };

const dayLabel = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const asDate = (day: string) => new Date(`${day}T12:00:00Z`);

export function CreatedPerDayChart({ days }: Props) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const peak = days.reduce((a, b) => (b.count > a.count ? b : a), days[0]);
  const today = days.at(-1)!;

  return (
    <figure>
      <figcaption className="sr-only">Tickets créés chaque jour sur les 14 derniers jours</figcaption>
      <div className="flex h-52 items-end gap-2 border-b border-slate-200" aria-hidden="true">
        {days.map((d) => {
          const isToday = d === today;
          // Étiquette directe seulement sur le pic et sur aujourd'hui.
          const labelled = d.count > 0 && (d === peak || isToday);
          return (
            <div key={d.day} className="group relative flex h-full flex-1 flex-col items-center justify-end">
              {labelled && <span className="mb-1 text-xs font-medium text-slate-500">{d.count}</span>}
              <div
                className={`w-full max-w-7 rounded-t ${isToday ? "bg-violet-600" : "bg-indigo-600"} ${d.count === 0 ? "h-0.5 bg-slate-200!" : ""} group-hover:opacity-80`}
                style={d.count > 0 ? { height: `${(d.count / max) * 85}%` } : undefined}
              />
              <span className="pointer-events-none absolute bottom-full z-10 mb-2 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block">
                {dayLabel.format(asDate(d.day))} : {d.count} ticket{d.count > 1 ? "s" : ""}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2 text-center text-xs text-slate-500" aria-hidden="true">
        {days.map((d) => (
          <span key={d.day} className="flex-1">
            {Number(d.day.slice(8))}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <thead>
          <tr>
            <th>Jour</th>
            <th>Tickets créés</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}>
              <td>{dayLabel.format(asDate(d.day))}</td>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function chartMonth(days: { day: string }[]): string {
  return monthLabel.format(asDate(days.at(-1)!.day));
}
