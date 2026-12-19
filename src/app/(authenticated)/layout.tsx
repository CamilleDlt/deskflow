// Layout des écrans connectés : barre latérale + en-tête.
// Vérifie la session en base (requirePageUser) avant d'afficher quoi que ce
// soit, puis transmet l'utilisateur au menu, filtré selon son rôle.
// Pour un technicien, la pastille de « File d'attente » compte les retards.
import { AppShell } from "@/components/layout/AppShell";
import { hasMinRole } from "@/domain/roles";
import { requirePageUser } from "@/lib/auth/page-guards";
import { countLateTickets } from "@/lib/queue";

export default async function AuthenticatedLayout({ children }: LayoutProps<"/">) {
  const user = await requirePageUser();
  const badges: Record<string, number> = hasMinRole(user.role, "AGENT") ? { "/queue": await countLateTickets() } : {};
  return (
    <AppShell user={{ name: user.name, role: user.role }} badges={badges}>
      {children}
    </AppShell>
  );
}
