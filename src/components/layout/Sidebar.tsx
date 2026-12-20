// Contenu de la barre latérale : navigation, encart « Assistant IA »,
// utilisateur connecté (lien vers son profil) et déconnexion. Réutilisé tel quel dans le menu mobile.
import {
  ChartNoAxesColumn,
  Inbox,
  List,
  Plus,
  Settings,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { ROLE_LABELS, type Role } from "@/domain/roles";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Avatar } from "@/components/ui/Avatar";
import { NAV_SECTIONS, navForRole, type NavIcon } from "./nav";
import { NavLink } from "./NavLink";

const ICONS: Record<NavIcon, LucideIcon> = {
  inbox: Inbox,
  plus: Plus,
  list: List,
  chart: ChartNoAxesColumn,
  settings: Settings,
};

const PROFILE_HREF = "/profile";
const ALL_HREFS = [...NAV_SECTIONS.flatMap((s) => s.items.map((i) => i.href)), PROFILE_HREF];

export type SidebarUser = { name: string; role: Role };

// badges : pastille chiffrée par adresse (ex. retards sur « File d'attente »).
export function SidebarNav({ role, badges = {} }: { role?: Role; badges?: Record<string, number> }) {
  return (
    <nav aria-label="Navigation principale" className="flex flex-col gap-6">
      {navForRole(role).map((section) => (
        <div key={section.title}>
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {section.title}
          </p>
          <ul className="flex flex-col gap-1">
            {section.items.map((item) => {
              const Icon = ICONS[item.icon];
              return (
                <li key={item.href}>
                  <NavLink href={item.href} allHrefs={ALL_HREFS}>
                    <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                    {item.label}
                    {badges[item.href] ? (
                      <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white">
                        {badges[item.href]}
                        <span className="sr-only"> en retard</span>
                      </span>
                    ) : null}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SidebarFooter({ user }: { user?: SidebarUser }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl bg-linear-to-br from-indigo-50 to-violet-100 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-indigo-700">
          <Sparkles className="size-4" aria-hidden="true" />
          Assistant IA
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          Bientôt : posez vos questions sur la doc et vos tickets.
        </p>
      </div>
      {user && (
        <div className="flex items-center gap-1">
          <div className="min-w-0 flex-1">
            <NavLink href={PROFILE_HREF} allHrefs={ALL_HREFS}>
              <Avatar name={user.name} variant="solid" />
              <span className="min-w-0">
                <span className="sr-only">Mon profil : </span>
                <span className="block truncate font-semibold">{user.name}</span>
                <span className="block text-xs font-normal text-slate-500">{ROLE_LABELS[user.role]}</span>
              </span>
            </NavLink>
          </div>
          <LogoutButton />
        </div>
      )}
    </div>
  );
}
