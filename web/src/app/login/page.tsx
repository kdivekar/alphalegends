import { Suspense } from "react";
import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in · Alpha Legends" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-center text-2xl font-bold">Log in</h1>
      <Card>
        <Suspense>
          <LoginForm />
        </Suspense>
      </Card>
    </main>
  );
}
