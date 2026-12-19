// Pied de liste : « 10 tickets sur 18 · page 1 sur 2 », Précédent / Suivant.
// Les pages passent par l'URL : chaque bouton est un lien.
import Link from "next/link";

type Props = { shown: number; total: number; page: number; pages: number; hrefFor: (page: number) => string };

export function Pagination({ shown, total, page, pages, hrefFor }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4">
      <p className="text-sm text-slate-500">
        {shown} ticket{shown > 1 ? "s" : ""} sur {total}
        {pages > 1 && ` · page ${Math.min(page, pages)} sur ${pages}`}
      </p>
      <div className="flex gap-2">
        <PageLink href={hrefFor(page - 1)} disabled={page <= 1}>
          Précédent
        </PageLink>
        <PageLink href={hrefFor(page + 1)} disabled={page >= pages}>
          Suivant
        </PageLink>
      </div>
    </div>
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
