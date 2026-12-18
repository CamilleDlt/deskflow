// Layout des écrans connectés : barre latérale + en-tête.
// À l'incrément 2, il lira l'utilisateur courant (getCurrentUser) pour
// filtrer le menu selon son rôle ; pour l'instant, tout le menu est visible.
import { AppShell } from "@/components/layout/AppShell";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
