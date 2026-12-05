import { Suspense } from "react";
import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Sign up · Alpha Legends" };

export default function SignupPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-center text-2xl font-bold">Create your account</h1>
      <Card>
        <Suspense>
          <SignupForm />
        </Suspense>
      </Card>
    </main>
  );
}
