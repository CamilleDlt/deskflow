// Pastilles métier : une couleur fixe par priorité, statut et rôle,
// pour que chaque valeur se reconnaisse au premier coup d'œil sur tous les écrans.
import { PRIORITY_LABELS, type Priority } from "@/domain/priorities";
import { ROLE_LABELS, type Role } from "@/domain/roles";
import { TICKET_STATUS_LABELS, type TicketStatus } from "@/domain/ticket-status";
import { Chip, type ChipTone } from "./ui/Chip";

const PRIORITY_TONES: Record<Priority, ChipTone> = {
  BASSE: "slate",
  NORMALE: "blue",
  HAUTE: "orange",
  CRITIQUE: "red",
};

const STATUS_TONES: Record<TicketStatus, ChipTone> = {
  NOUVEAU: "violet",
  EN_COURS: "blue",
  EN_ATTENTE: "amber",
  RESOLU: "green",
  CLOTURE: "slate",
};

const ROLE_TONES: Record<Role, ChipTone> = {
  EMPLOYEE: "slate",
  AGENT: "indigo",
  ADMIN: "violet",
};

export function PriorityChip({ priority }: { priority: Priority }) {
  return (
    <Chip tone={PRIORITY_TONES[priority]} dot>
      {PRIORITY_LABELS[priority]}
    </Chip>
  );
}

export function StatusChip({ status }: { status: TicketStatus }) {
  return (
    <Chip tone={STATUS_TONES[status]} dot>
      {TICKET_STATUS_LABELS[status]}
    </Chip>
  );
}

export function RoleChip({ role }: { role: Role }) {
  return <Chip tone={ROLE_TONES[role]}>{ROLE_LABELS[role]}</Chip>;
}
