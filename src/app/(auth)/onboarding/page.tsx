"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, FieldError, Input, Label } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export default function OnboardingPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("company")).trim();
    setPending(true);
    setError("");
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${crypto.randomUUID().slice(0, 6)}`;
    const { data, error } = await authClient.organization.create({ name, slug });
    if (error || !data) {
      setPending(false);
      return setError(
        error?.status === 403
          ? "Your invitation doesn't include a new workspace. Ask your workspace owner to invite you, or get in touch with us."
          : (error?.message ?? "Couldn't create the workspace. Try again."),
      );
    }
    await authClient.organization.setActive({ organizationId: data.id });
    router.push("/app");
    router.refresh();
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-balance">Set up your workspace</h1>
      <p className="mt-1.5 mb-8 text-sm text-muted">
        A workspace holds your company&apos;s converted documents. You can invite your team once it&apos;s set up.
      </p>
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <Label htmlFor="company">Company name</Label>
          <Input id="company" name="company" autoComplete="organization" placeholder="Acme Supply Co." required />
        </div>
        <FieldError>{error}</FieldError>
        <Button variant="primary" className="h-10 w-full" disabled={pending}>
          {pending ? "Setting up…" : "Continue"}
        </Button>
      </form>
    </>
  );
}
