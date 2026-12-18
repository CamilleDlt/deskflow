"use client";
// Seule partie « client » de la barre latérale : elle lit l'adresse courante
// (usePathname) pour surligner le lien actif.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";
import { activeHref } from "./nav";

type NavLinkProps = {
  href: string;
  allHrefs: string[];
  children: ReactNode;
};

export function NavLink({ href, allHrefs, children }: NavLinkProps) {
  const pathname = usePathname();
  const active = activeHref(pathname, allHrefs) === href;

  // Sur téléphone, le menu est un <details> : on le referme après un clic.
  function closeMobileMenu(event: MouseEvent<HTMLAnchorElement>) {
    event.currentTarget.closest("details")?.removeAttribute("open");
  }

  return (
    <Link
      href={href}
      onClick={closeMobileMenu}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
        active
          ? "bg-indigo-50 text-indigo-700"
          : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      {children}
    </Link>
  );
}
