"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, FieldError, Input, Label } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function DeleteWorkspace({ organizationId, name }: { organizationId: string; name: string }) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onDelete() {
    setPending(true);
    setError("");
    const { error } = await authClient.organization.delete({ organizationId });
    setPending(false);
    if (error) return setError(error.status === 403 ? "Only the workspace owner can delete it." : error.message ?? "Couldn't delete the workspace.");
    router.push("/onboarding");
    router.refresh();
  }

  return (
    <div className="rounded-lg bg-danger-soft/60 px-4 py-4">
      <p className="text-sm">
        Deletes this workspace, its whole history and its member list. Spreadsheets already sent to Google Sheets stay in your Drive. This can&apos;t be undone.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="w-full max-w-xs">
          <Label htmlFor="confirm-name">Type <span className="font-semibold">{name}</span> to confirm</Label>
          <Input id="confirm-name" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </div>
        <Button className="h-10 border-danger/40 text-danger hover:border-danger hover:bg-danger-soft" disabled={typed !== name || pending} onClick={onDelete}>
          {pending ? "Deleting…" : "Delete workspace"}
        </Button>
      </div>
      <div className="mt-3"><FieldError>{error}</FieldError></div>
    </div>
  );
}
