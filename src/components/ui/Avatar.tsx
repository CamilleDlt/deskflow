// Pastille ronde avec les initiales d'une personne.
// soft : fond clair (listes, tableaux) · solid : dégradé (utilisateur connecté).
import { getInitials } from "@/lib/initials";

type AvatarProps = {
  name: string;
  size?: "sm" | "md" | "lg";
  variant?: "soft" | "solid";
};

const SIZES = {
  sm: "size-7 text-[11px]",
  md: "size-9 text-xs",
  lg: "size-16 text-lg",
};

const VARIANTS = {
  soft: "bg-indigo-50 text-indigo-700",
  solid: "bg-linear-to-br from-indigo-600 to-violet-600 text-white",
};

export function Avatar({ name, size = "md", variant = "soft" }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${SIZES[size]} ${VARIANTS[variant]}`}
    >
      {getInitials(name)}
    </span>
  );
}
