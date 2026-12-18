// Écran 3 de la maquette : « Nouveau ticket ».
// La page charge les catégories et les délais SLA ; le formulaire (composant
// client) les affiche et envoie le ticket à POST /api/tickets.
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { NewTicketForm } from "@/components/tickets/NewTicketForm";
import { requirePageRole } from "@/lib/auth/page-guards";
import { getTicketFormOptions } from "@/lib/tickets";

export const metadata: Metadata = { title: "Nouveau ticket" };

export default async function NewTicketPage() {
  await requirePageRole("EMPLOYEE");
  const { categories, slaPolicies } = await getTicketFormOptions();

  return (
    <>
      <PageHeader
        title="Nouveau ticket"
        description="Décrivez votre problème : un technicien le prend en charge selon sa priorité."
      />
      <NewTicketForm categories={categories} slaPolicies={slaPolicies} />
    </>
  );
}
