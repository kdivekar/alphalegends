import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getGroupContext } from "@/lib/group";
import { Card, SectionTitle } from "@/components/ui";
import { InviteCard } from "@/components/invite-card";
import { LogoUploader } from "./logo-uploader";
import { RenameGroupForm, RenameMeForm, ResetInviteButton } from "./forms";
import { WeightsForm } from "./weights-form";

export const metadata: Metadata = { title: "Group settings · Alpha Legends" };

export default function SettingsPage({ params }: PageProps<"/g/[slug]/settings">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6">
      <Suspense fallback={<p className="text-zinc-500">Loading settings…</p>}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { group, me, isAdmin, weights } = await getGroupContext(slug, `/g/${slug}/settings`);

  return (
    <>
      <div>
        <Link href={`/g/${slug}`} className="text-sm text-zinc-500 hover:underline">← {group.name}</Link>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      </div>

      <Card className="flex flex-col gap-4">
        <SectionTitle>You</SectionTitle>
        <RenameMeForm slug={slug} name={me.display_name} />
      </Card>

      {isAdmin && (
        <>
          <Card className="flex flex-col gap-4">
            <SectionTitle>Group logo</SectionTitle>
            <LogoUploader slug={slug} groupId={group.id} name={group.name} logoUrl={group.logo_url} />
          </Card>
          <Card className="flex flex-col gap-4">
            <SectionTitle>Group name</SectionTitle>
            <RenameGroupForm slug={slug} name={group.name} />
          </Card>
          <Card className="flex flex-col gap-3">
            <SectionTitle>Player of the session points</SectionTitle>
            <p className="text-sm text-zinc-500">
              Each player earns points from their stats in a session. The editor suggests the top scorer as player of
              the session; you still make the final pick.
            </p>
            <WeightsForm slug={slug} weights={weights} />
          </Card>
          <InviteCard code={group.invite_code} />
          <Card className="flex flex-col gap-3">
            <SectionTitle>Invite link leaked?</SectionTitle>
            <p className="text-sm text-zinc-500">Resetting creates a new link and code. People already in the group stay in.</p>
            <ResetInviteButton slug={slug} />
          </Card>
        </>
      )}
    </>
  );
}
