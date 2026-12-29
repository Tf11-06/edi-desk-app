import { cookies } from "next/headers";
import Link from "next/link";
import { access, INVITE_COOKIE, INVITE_ONLY } from "@/lib/server/access";
import { SignUpForm } from "./sign-up-form";

export const metadata = { title: "Create your account" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const { invite } = await searchParams;
  const token = (await cookies()).get(INVITE_COOKIE)?.value;
  // The invited email is looked up from the cookie, so it never sits in a URL.
  const email = token ? await access.inviteEmail(token) : null;

  if (email) return <SignUpForm email={email} />;
  if (!INVITE_ONLY) return <SignUpForm />;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-balance">Early access is by invitation</h1>
      <p className="mt-1.5 text-sm text-muted">
        {invite === "invalid"
          ? "That invitation link has already been used or doesn't exist. Sign in if you've set up your account, or ask for a new link."
          : "We're opening EDI Desk to a few vendors at a time. Join the waitlist and we'll send you an invitation."}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/#waitlist" className="inline-flex h-10 items-center rounded-md bg-spruce px-4 text-sm font-medium text-white hover:bg-spruce-700">
          Join the waitlist
        </Link>
        <Link href="/sign-in" className="inline-flex h-10 items-center rounded-md border border-line bg-white px-4 text-sm font-medium hover:bg-spruce-soft/60">
          Sign in
        </Link>
      </div>
    </>
  );
}
