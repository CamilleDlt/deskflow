// Mise en page commune des écrans connectés.
// - Ordinateur (lg et plus) : barre latérale fixe à gauche.
// - Téléphone : barre du haut avec un menu dépliant (<details>, sans JavaScript).
import { Menu } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { SidebarFooter, SidebarNav, type SidebarUser } from "./Sidebar";

type AppShellProps = { user?: SidebarUser; badges?: Record<string, number>; children: ReactNode };

export function AppShell({ user, badges, children }: AppShellProps) {
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white px-4 py-5 lg:flex">
        <div className="flex flex-col gap-7">
          <div className="px-2">
            <Logo />
          </div>
          <SidebarNav role={user?.role} badges={badges} />
        </div>
        <SidebarFooter user={user} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <details className="border-b border-slate-200 bg-white lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 [&::-webkit-details-marker]:hidden">
            <Logo />
            <span className="rounded-lg p-2 text-slate-600 hover:bg-slate-100">
              <Menu className="size-5" aria-hidden="true" />
              <span className="sr-only">Ouvrir le menu</span>
            </span>
          </summary>
          <div className="flex flex-col gap-6 px-4 pb-5">
            <SidebarNav role={user?.role} badges={badges} />
            <SidebarFooter user={user} />
          </div>
        </details>

        <main className="w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
