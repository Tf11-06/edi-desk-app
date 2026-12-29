import { NextResponse } from "next/server";
import { access, INVITE_COOKIE } from "@/lib/server/access";

/** The link in an invitation: remembers the invite, then opens sign-up with the email filled in. */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const target = new URL("/sign-up", request.url);
  if (!(await access.inviteEmail(token))) {
    target.searchParams.set("invite", "invalid");
    return NextResponse.redirect(target);
  }
  const res = NextResponse.redirect(target);
  res.cookies.set(INVITE_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 14, path: "/" });
  return res;
}
