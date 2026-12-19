// Onglets de filtre d'une liste (« Tous », « En cours »…), avec compteur
// facultatif. Chaque onglet est un lien : le filtre vit dans l'URL.
import Link from "next/link";

export type FilterTab = { key: string; label: string; href: string; count?: number; active: boolean };

export function FilterTabs({ label, tabs }: { label: string; tabs: FilterTab[] }) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
            tab.active
              ? "bg-linear-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className={`rounded-md px-1.5 text-xs ${tab.active ? "bg-white/25" : "bg-slate-100 text-slate-500"}`}>
              {tab.count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
