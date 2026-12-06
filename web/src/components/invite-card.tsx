import { siteUrl } from "@/lib/site-url";
import { Card, SectionTitle } from "./ui";
import { CopyButton } from "./copy-button";

export async function InviteCard({ code }: { code: string }) {
  const link = `${await siteUrl()}/join/${code}`;
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>Invite players</SectionTitle>
      <p className="text-sm text-zinc-500">
        Share this link. Anyone with it can join after signing up. Code: <code className="font-mono font-semibold text-zinc-700 dark:text-zinc-300">{code}</code>
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <code className="flex-1 truncate rounded-xl bg-zinc-100 px-3 py-2 font-mono text-sm dark:bg-zinc-800">{link}</code>
        <CopyButton text={link} label="Copy link" />
      </div>
    </Card>
  );
}
