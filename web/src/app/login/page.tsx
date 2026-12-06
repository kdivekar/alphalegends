import { Suspense } from "react";
import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { BrandMark } from "@/components/site-header";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in · Alpha Legends" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <BrandMark className="size-12" />
        <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
        <p className="text-sm text-zinc-500">Log in to see your groups and stats.</p>
      </div>
      <Card>
        <Suspense>
          <LoginForm />
        </Suspense>
      </Card>
    </main>
  );
}
