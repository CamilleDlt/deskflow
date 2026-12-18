// Petite pastille colorée (priorité, statut, rôle, état d'un compte…).
// dot : ajoute le point de couleur devant le texte, comme dans la maquette.
import type { ReactNode } from "react";

export type ChipTone =
  | "slate"
  | "blue"
  | "orange"
  | "red"
  | "violet"
  | "amber"
  | "green"
  | "indigo";

const TONES: Record<ChipTone, { chip: string; dot: string }> = {
  slate: { chip: "bg-slate-100 text-slate-700", dot: "bg-slate-500" },
  blue: { chip: "bg-blue-50 text-blue-700", dot: "bg-blue-600" },
  orange: { chip: "bg-orange-50 text-orange-700", dot: "bg-orange-500" },
  red: { chip: "bg-red-50 text-red-700", dot: "bg-red-600" },
  violet: { chip: "bg-violet-50 text-violet-700", dot: "bg-violet-600" },
  amber: { chip: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  green: { chip: "bg-green-50 text-green-700", dot: "bg-green-600" },
  indigo: { chip: "bg-indigo-50 text-indigo-700", dot: "bg-indigo-600" },
};

type ChipProps = { tone?: ChipTone; dot?: boolean; children: ReactNode };

export function Chip({ tone = "slate", dot = false, children }: ChipProps) {
  const { chip, dot: dotColor } = TONES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${chip}`}
    >
      {dot && <span aria-hidden="true" className={`size-1.5 rounded-full ${dotColor}`} />}
      {children}
    </span>
  );
}
