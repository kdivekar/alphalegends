import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getGroupContext } from "@/lib/group";
import { Card } from "@/components/ui";
import { NewSessionForm } from "./new-session-form";

export default function NewSessionPage({ params }: PageProps<"/g/[slug]/sessions/new">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 p-4 sm:p-6">
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { group, isAdmin } = await getGroupContext(slug, `/g/${slug}/sessions/new`);
  if (!isAdmin) notFound();
  return (
    <>
      <div>
        <Link href={`/g/${slug}`} className="text-sm text-zinc-500 hover:underline">← {group.name}</Link>
        <h1 className="text-2xl font-bold">New session</h1>
      </div>
      <Card>
        <NewSessionForm slug={slug} />
      </Card>
    </>
  );
}
