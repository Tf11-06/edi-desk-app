"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GoogleButton } from "@/components/google-button";
import { Button, FieldError, Input, Label } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export default function SignInPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError("");
    const { error } = await authClient.signIn.email({ email: String(form.get("email")), password: String(form.get("password")) });
    setPending(false);
    if (error) return setError(error.status === 401 ? "That email and password don't match an account." : error.message ?? "Couldn't sign in. Try again.");
    router.push("/app");
    router.refresh();
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-balance">Sign in</h1>
      <p className="mt-1.5 mb-8 text-sm text-muted">Pick up where your last batch left off.</p>
      <GoogleButton label="Sign in with Google" callbackURL="/app" />
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <Label htmlFor="email">Work email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <FieldError>{error}</FieldError>
        <Button variant="primary" className="h-10 w-full" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted">
        New here?{" "}
        <Link href="/sign-up" className="font-medium text-spruce underline underline-offset-4 hover:decoration-2">
          Create an account
        </Link>
      </p>
    </>
  );
}
