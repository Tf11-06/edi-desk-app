"use client";

import { useState, useTransition } from "react";
import { CopyField } from "@/components/copy-field";
import { Button, FieldError, Input, Label } from "@/components/ui";
import { inviteTeammate } from "./actions";

export function InviteTeammate() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);

  return (
    <div className="mt-4">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const email = String(new FormData(form).get("email"));
          setError("");
          startTransition(async () => {
            const result = await inviteTeammate(email);
            if (result.ok) {
              setLink(result);
              form.reset();
            } else setError(result.error);
          });
        }}
      >
        <div className="w-full max-w-sm">
          <Label htmlFor="teammate-email">Invite a teammate</Label>
          <Input id="teammate-email" name="email" type="email" placeholder="teammate@yourcompany.com" required />
        </div>
        <Button variant="primary" className="h-10" disabled={pending}>
          {pending ? "Creating link…" : "Create invite link"}
        </Button>
      </form>
      <div className="mt-3 max-w-xl"><FieldError>{error}</FieldError></div>
      {link && (
        <div role="status" className="mt-3 max-w-2xl rounded-md bg-spruce-soft px-4 py-3 text-sm">
          <p>
            Send this link to <span className="font-medium">{link.email}</span>. It works once, and they&apos;ll land in this workspace.
          </p>
          <CopyField value={link.url} />
        </div>
      )}
    </div>
  );
}
