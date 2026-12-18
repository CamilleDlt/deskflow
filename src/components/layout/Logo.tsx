import { Inbox } from "lucide-react";
import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-xl bg-linear-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/30">
        <Inbox className="size-5" aria-hidden="true" />
      </span>
      <span className="font-display text-xl font-bold tracking-tight">DeskFlow</span>
    </Link>
  );
}
