// Indicateur chiffré en haut d'un écran : icône colorée, libellé, valeur.
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/Card";

const TONES = {
  indigo: "bg-indigo-50 text-indigo-600",
  amber: "bg-amber-50 text-amber-600",
  green: "bg-green-50 text-green-600",
};

type StatCardProps = { icon: LucideIcon; label: string; value: number; tone: keyof typeof TONES };

export function StatCard({ icon: Icon, label, value, tone }: StatCardProps) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${TONES[tone]}`}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="font-display text-2xl font-bold">{value}</p>
      </div>
    </Card>
  );
}
