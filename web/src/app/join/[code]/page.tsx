import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { Card } from "@/components/ui";
import { JoinGroupForm } from "@/app/groups/forms";

export const metadata: Metadata = { title: "Join a group · Alpha Legends" };

export default function JoinPage({ params }: PageProps<"/join/[code]">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-center text-2xl font-bold">Join a group</h1>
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
