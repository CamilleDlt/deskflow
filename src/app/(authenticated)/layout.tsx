// Layout des écrans connectés : barre latérale + en-tête.
// Vérifie la session en base (requirePageUser) avant d'afficher quoi que ce
// soit, puis transmet l'utilisateur au menu, filtré selon son rôle.
import { AppShell } from "@/components/layout/AppShell";
import { requirePageUser } from "@/lib/auth/page-guards";

export default async function AuthenticatedLayout({ children }: LayoutProps<"/">) {
  const user = await requirePageUser();
  return <AppShell user={{ name: user.name, role: user.role }}>{children}</AppShell>;
}
