// Écran 8 de la maquette : « Mon profil » (tous les rôles).
// Informations personnelles, mot de passe, jetons API, déconnexion.
import type { Metadata } from "next";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { ApiTokensCard } from "@/components/profile/ApiTokensCard";
import { PasswordForm } from "@/components/profile/PasswordForm";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { Avatar } from "@/components/ui/Avatar";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { ROLE_LABELS } from "@/domain/roles";
import { listApiTokens } from "@/lib/auth/api-tokens";
import { requirePageUser } from "@/lib/auth/page-guards";
import { formatDay, formatMonth, formatRelativeDate } from "@/lib/format-date";
import { getMemberSince } from "@/lib/profile";

export const metadata: Metadata = { title: "Mon profil" };

export default async function ProfilePage() {
  const user = await requirePageUser();
  const [since, tokens] = await Promise.all([getMemberSince(user.id), listApiTokens(user.id)]);

  return (
    <>
      <header className="mb-6 flex items-center gap-4">
        <Avatar name={user.name} size="lg" variant="solid" />
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-bold tracking-tight sm:text-3xl">{user.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {ROLE_LABELS[user.role]} · membre depuis {formatMonth(since)}
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-6">
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Informations personnelles" />
            <CardBody>
              <ProfileForm name={user.name} email={user.email} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Mot de passe" />
            <CardBody>
              <PasswordForm />
            </CardBody>
          </Card>
        </div>

        <ApiTokensCard
          tokens={tokens.map((t) => ({
            id: t.id,
            name: t.name,
            scope: t.scope,
            preview: t.preview,
            created: formatDay(t.createdAt),
            lastUsed: t.lastUsedAt ? formatRelativeDate(t.lastUsedAt) : "Jamais",
          }))}
        />

        <div>
          <LogoutButton full />
        </div>
      </div>
    </>
  );
}
