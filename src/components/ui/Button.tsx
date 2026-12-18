// Boutons de la maquette. Deux formes, un seul style :
// - <Button> pour une action (envoyer un formulaire, ouvrir un menu…) ;
// - <ButtonLink> pour une navigation (lien Next.js stylé en bouton).
import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";
type Size = "sm" | "md";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 " +
  "disabled:pointer-events-none disabled:opacity-50";

const VARIANTS: Record<Variant, string> = {
  // Action principale : dégradé indigo → violet, comme « Nouveau ticket ».
  primary:
    "bg-linear-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/30 hover:from-indigo-700 hover:to-violet-700",
  // Action secondaire : fond blanc bordé, comme « Annuler » ou « Modifier ».
  secondary: "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50",
  // Action destructive : « Révoquer », « Se déconnecter ».
  danger: "border border-red-200 bg-white text-red-600 hover:bg-red-50",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
};

const SIZES: Record<Size, string> = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2.5 text-sm",
};

type StyleProps = { variant?: Variant; size?: Size };

function buttonClasses({ variant = "primary", size = "md" }: StyleProps, extra = "") {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & StyleProps) {
  return (
    <button type={type} className={buttonClasses({ variant, size }, className)} {...props} />
  );
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & StyleProps) {
  return <Link className={buttonClasses({ variant, size }, className)} {...props} />;
}
