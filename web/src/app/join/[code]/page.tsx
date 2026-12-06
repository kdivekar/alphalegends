import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui";
import { BrandMark } from "@/components/site-header";
import { JoinGroupForm } from "@/app/groups/forms";

export const metadata: Metadata = { title: "Join a group · Alpha Legends" };

export default function JoinPage({ params }: PageProps<"/join/[code]">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <BrandMark className="size-12" />
        <h1 className="text-2xl font-bold tracking-tight">Join a group</h1>
        <p className="text-sm text-zinc-500">You were invited to play. Welcome!</p>
      </div>
      <Card>
        <Suspense>
          <Join params={params} />
        </Suspense>
      </Card>
    </main>
  );
}

async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  await requireUser(`/join/${encodeURIComponent(code)}`);
  return <JoinGroupForm defaultCode={decodeURIComponent(code)} />;
}
