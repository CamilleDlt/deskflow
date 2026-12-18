// Liens de la barre latérale, groupés par section.
// minRole : rôle minimal pour voir le lien. Le serveur revérifie toujours les
// droits : masquer un lien est un confort, jamais une sécurité.
import { hasMinRole, type Role } from "../../domain/roles";

export type NavIcon = "inbox" | "plus" | "list" | "chart" | "settings";

export type NavItem = {
  label: string;
  href: string;
  icon: NavIcon;
  minRole: Role;
};

export type NavSection = { title: string; items: NavItem[] };

export const NAV_SECTIONS: NavSection[] = [
  {
    title: "Support",
    items: [
      { label: "Mes tickets", href: "/tickets", icon: "inbox", minRole: "EMPLOYEE" },
      { label: "Nouveau ticket", href: "/tickets/new", icon: "plus", minRole: "EMPLOYEE" },
      { label: "File d'attente", href: "/queue", icon: "list", minRole: "AGENT" },
    ],
  },
  {
    title: "Pilotage",
    items: [
      { label: "Tableau de bord", href: "/dashboard", icon: "chart", minRole: "ADMIN" },
      { label: "Administration", href: "/admin", icon: "settings", minRole: "ADMIN" },
    ],
  },
];

// Sections visibles pour un rôle ; les sections vides disparaissent.
// Sans rôle (pas encore d'authentification), tout est affiché.
export function navForRole(role?: Role): NavSection[] {
  if (!role) return NAV_SECTIONS;
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => hasMinRole(role, item.minRole)),
  })).filter((section) => section.items.length > 0);
}

// Lien actif = celui dont l'adresse est le plus long préfixe de la page courante.
// Ainsi /tickets/42 active « Mes tickets », mais /tickets/new active « Nouveau ticket ».
export function activeHref(pathname: string, hrefs: string[]): string | null {
  const matches = hrefs.filter(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
  if (matches.length === 0) return null;
  return matches.reduce((a, b) => (b.length > a.length ? b : a));
}
