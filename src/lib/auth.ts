import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { organization } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { access, INVITE_COOKIE, NOT_INVITED } from "@/lib/server/access";

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          // drive.file only reaches sheets the user creates or picks through this app.
          scope: ["https://www.googleapis.com/auth/drive.file"],
          accessType: "offline" as const,
          prompt: "consent" as const,
        },
      }
    : undefined;

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: { enabled: true },
  socialProviders: google,
  plugins: [
    organization({
      // A workspace comes from an owner invite, once: teammates never create one,
      // and leaving or deleting a workspace doesn't yield a fresh allowance.
      organizationLimit: async (user) => {
        const [membership] = await db.select({ id: schema.member.id }).from(schema.member).where(eq(schema.member.userId, user.id)).limit(1);
        return !!membership || !(await access.mayCreateWorkspace(user.email));
      },
      organizationHooks: {
        beforeCreateOrganization: async ({ user }) => {
          if (!user?.email || !(await access.claimWorkspace(user.email))) {
            throw new APIError("FORBIDDEN", { message: "Your invitation doesn't include a new workspace." });
          }
        },
      },
    }),
    nextCookies(),
  ],
  databaseHooks: {
    user: {
      create: {
        // Invite-only early access, for email and Google sign-ups alike.
        before: async (user, ctx) => {
          const token = readCookie(ctx?.headers?.get("cookie") ?? null, INVITE_COOKIE);
          if (!(await access.canSignUp(user.email, token))) throw new APIError("FORBIDDEN", { message: NOT_INVITED });
        },
        after: async (user) => {
          await access.accept(user.email, user.id);
        },
      },
    },
    session: {
      create: {
        // Returning users land in their workspace instead of onboarding.
        before: async (session) => {
          const [membership] = await db
            .select({ organizationId: schema.member.organizationId })
            .from(schema.member)
            .where(eq(schema.member.userId, session.userId))
            .orderBy(schema.member.createdAt)
            .limit(1);
          return { data: { ...session, activeOrganizationId: membership?.organizationId ?? null } };
        },
      },
    },
  },
});

function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return undefined;
}
