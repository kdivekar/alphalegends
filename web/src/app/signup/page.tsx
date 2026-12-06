import { Suspense } from "react";
import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { BrandMark } from "@/components/site-header";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Sign up · Alpha Legends" };

export default function SignupPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <BrandMark className="size-12" />
        <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>
        <p className="text-sm text-zinc-500">Your name is how teammates will see you.</p>
      </div>
      <Card>
        <Suspense>
          <SignupForm />
        </Suspense>
      </Card>
    </main>
  );
}
