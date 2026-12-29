"use client";

import { Check } from "lucide-react";
import { useState, useTransition } from "react";
import { CopyField } from "@/components/copy-field";
import { Button, FieldError, Input, Label } from "@/components/ui";
import { inviteAction } from "./actions";

type WaitlistRow = { email: string; company: string; note: string | null; joined: string; invited: boolean };
type InviteRow = { email: string; url: string; sent: string; accepted: boolean };

export function InvitePanel({ waitlist, invites }: { waitlist: WaitlistRow[]; invites: InviteRow[] }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [latest, setLatest] = useState<{ email: string; url: string } | null>(null);

  function invite(email: string) {
    setError("");
    startTransition(async () => {
      const result = await inviteAction(email);
      if (result.ok) setLatest({ email: result.email, url: result.url });
      else setError(result.error);
    });
  }

  return (
    <>
      <form
        className="mt-8 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          invite(String(new FormData(e.currentTarget).get("email")));
          e.currentTarget.reset();
        }}
      >
        <div className="w-full max-w-sm">
          <Label htmlFor="invite-email">Invite by email</Label>
          <Input id="invite-email" name="email" type="email" placeholder="ap@vendor.com" required />
        </div>
        <Button variant="primary" className="h-10" disabled={pending}>
          {pending ? "Creating link…" : "Create invite link"}
        </Button>
      </form>
      <div className="mt-3 max-w-xl">
        <FieldError>{error}</FieldError>
      </div>
      {latest && (
        <div role="status" className="mt-4 max-w-2xl rounded-md bg-spruce-soft px-4 py-3 text-sm">
          <p>
            Link for <span className="font-medium">{latest.email}</span>. Send it to them; it works once.
          </p>
          <CopyField value={latest.url} />
        </div>
      )}

      <section className="mt-12" aria-labelledby="waitlist-heading">
        <h2 id="waitlist-heading" className="text-base font-semibold">Waitlist</h2>
        {waitlist.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nobody yet. People who join from the website show up here.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-line bg-white">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-line text-xs text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Joined</th>
                  <th className="px-3 py-2.5 font-medium">Email</th>
                  <th className="px-3 py-2.5 font-medium">Company</th>
                  <th className="px-3 py-2.5 font-medium">Retailers and volume</th>
                  <th className="px-4 py-2.5"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {waitlist.map((w) => (
                  <tr key={w.email} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-2.5 whitespace-nowrap text-muted">{w.joined}</td>
                    <td className="px-3 py-2.5">{w.email}</td>
                    <td className="px-3 py-2.5">{w.company}</td>
                    <td className="max-w-64 px-3 py-2.5 text-muted">{w.note}</td>
                    <td className="px-4 py-2.5 text-right">
                      {w.invited ? (
                        <span className="text-sm text-muted">Invited</span>
                      ) : (
                        <Button disabled={pending} onClick={() => invite(w.email)}>Invite</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-12" aria-labelledby="invites-heading">
        <h2 id="invites-heading" className="text-base font-semibold">Invitations</h2>
        {invites.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No invitations yet.</p>
        ) : (
          <ul className="mt-4 overflow-hidden rounded-lg border border-line bg-white">
            {invites.map((i) => (
              <li key={i.email} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line/70 px-4 py-3 text-sm last:border-0">
                <span className="min-w-48 font-medium">{i.email}</span>
                <span className="text-muted">{i.sent}</span>
                {i.accepted ? (
                  <span className="ml-auto inline-flex items-center gap-1 text-spruce"><Check className="size-4" aria-hidden="true" />Joined</span>
                ) : (
                  <span className="ml-auto"><CopyField value={i.url} compact /></span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
