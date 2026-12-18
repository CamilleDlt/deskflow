import { PageHeader } from "@/components/layout/PageHeader";
import { getCurrentUser } from "@/lib/auth/session";

export default async function Home() {
  // Déjà vérifié par le layout ; cache() évite une seconde requête en base.
  const user = await getCurrentUser();
  const firstName = user?.name.split(" ")[0];
  return (
    <PageHeader
      title={`Bienvenue${firstName ? `, ${firstName}` : ""}`}
      description="Le support interne, simple et suivi. Les écrans arrivent au fil des incréments."
    />
  );
}
