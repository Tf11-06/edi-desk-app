"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GoogleButton } from "@/components/google-button";
import { Button, FieldError, Input, Label } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

/** With `email`, the form is for an invitation to that address; without, it is open sign-up. */
export function SignUpForm({ email }: { email?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError("");
    const { error } = await authClient.signUp.email({
      name: String(form.get("name")),
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setPending(false);
    if (error) return setError(error.message ?? "Couldn't create your account. Try again.");
    router.push("/onboarding");
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-balance">Create your account</h1>
      <p className="mt-1.5 mb-8 text-sm text-muted">
        {email ? "You\u2019ve been invited to EDI Desk." : "Your account and everything you convert stay in this copy of EDI Desk."}
      </p>
      <GoogleButton label="Sign up with Google" callbackURL="/onboarding" />
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <Label htmlFor="name">Your name</Label>
          <Input id="name" name="name" autoComplete="name" required />
        </div>
        <div>
          <Label htmlFor="email">Work email</Label>
          {email ? (
            <>
              <Input id="email" name="email" type="email" autoComplete="email" value={email} readOnly required aria-describedby="email-hint" />
              <p id="email-hint" className="mt-1.5 text-xs text-muted">Your invitation is for this address.</p>
            </>
          ) : (
            <Input id="email" name="email" type="email" autoComplete="email" required />
          )}
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required aria-describedby="pw-hint" />
          <p id="pw-hint" className="mt-1.5 text-xs text-muted">At least 8 characters.</p>
        </div>
        <FieldError>{error}</FieldError>
        <Button variant="primary" className="h-10 w-full" disabled={pending}>
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-medium text-spruce underline underline-offset-4 hover:decoration-2">
          Sign in
        </Link>
      </p>
    </>
  );
}
