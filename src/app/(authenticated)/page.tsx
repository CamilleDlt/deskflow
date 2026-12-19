// Accueil : chacun arrive sur son écran de travail.
// Technicien et administrateur : la file d'attente ; demandeur : ses tickets.
import { redirect } from "next/navigation";
import { hasMinRole } from "@/domain/roles";
import { requirePageUser } from "@/lib/auth/page-guards";

export default async function Home() {
  const user = await requirePageUser();
  redirect(hasMinRole(user.role, "AGENT") ? "/queue" : "/tickets");
}
