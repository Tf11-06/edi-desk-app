import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import { seedWorkspace, testDb } from "@/test/test-db";
import { createAccessService, InviteUnavailableError } from "./access";

const admins = ["owner@example.com"];

describe("early access", () => {
  it("keeps the first waitlist entry per email, so nobody can overwrite someone else's", async () => {
    const access = createAccessService(await testDb(), admins);
    await access.joinWaitlist({ email: "Ana@Vendor.com", company: "Vendor", retailers: "Home Depot", monthlyVolume: "about 300" });
    await access.joinWaitlist({ email: "ana@vendor.com ", company: "Prankster" });

    expect(await access.waitlist()).toMatchObject([{ email: "ana@vendor.com", company: "Vendor", retailers: "Home Depot", monthlyVolume: "about 300", invited: false }]);
  });

  it("lets only invited emails sign up, with the token from their invite", async () => {
    const access = createAccessService(await testDb(), admins);
    const { token } = await access.invite("ana@vendor.com", "owner@example.com");

    expect(await access.canSignUp("ana@vendor.com", token)).toBe(true);
    expect(await access.canSignUp("ANA@vendor.com", token)).toBe(true);
    expect(await access.canSignUp("ana@vendor.com", "wrong")).toBe(false);
    expect(await access.canSignUp("ana@vendor.com", undefined)).toBe(false);
    expect(await access.canSignUp("bob@vendor.com", token)).toBe(false);
  });

  it("needs an invite even for the owner's email, so nobody can claim it first", async () => {
    const access = createAccessService(await testDb(), admins);
    expect(await access.canSignUp("owner@example.com", undefined)).toBe(false);
    const { token } = await access.invite("Owner@Example.com", "setup script");
    expect(await access.canSignUp("owner@example.com", token)).toBe(true);
    expect(access.isAdmin("Owner@Example.com")).toBe(true);
    expect(access.isAdmin("ana@vendor.com")).toBe(false);
  });

  it("finds the email an invite was sent to", async () => {
    const access = createAccessService(await testDb(), admins);
    const { token } = await access.invite("ana@vendor.com", "owner@example.com");
    expect(await access.inviteEmail(token)).toBe("ana@vendor.com");
    expect(await access.inviteEmail("nope")).toBeNull();
  });

  it("uses an invite once", async () => {
    const access = createAccessService(await testDb(), admins);
    const { token } = await access.invite("ana@vendor.com", "owner@example.com");
    await access.accept("ana@vendor.com");
    expect(await access.canSignUp("ana@vendor.com", token)).toBe(false);
  });

  it("won't re-invite someone who already has an account", async () => {
    const access = createAccessService(await testDb(), admins);
    await access.invite("ana@vendor.com", "owner@example.com");
    await access.accept("ana@vendor.com");
    await expect(access.invite("ana@vendor.com", "owner@example.com")).rejects.toThrow(/already has an account/);
  });

  it("puts an invited teammate straight into the workspace that invited them", async () => {
    const db = await testDb();
    const access = createAccessService(db, admins);
    const ws = await seedWorkspace(db);
    const { token } = await access.invite("bob@vendor.com", "owner@vendor.com", ws.orgId);
    expect(await access.canSignUp("bob@vendor.com", token)).toBe(true);

    const bobId = crypto.randomUUID();
    await db.insert(schema.user).values({ id: bobId, name: "Bob", email: "bob@vendor.com" });
    await access.accept("bob@vendor.com", bobId);

    const members = await db.select().from(schema.member).where(eq(schema.member.userId, bobId));
    expect(members).toMatchObject([{ organizationId: ws.orgId, role: "member" }]);
  });

  it("never hands one workspace owner a link someone else issued", async () => {
    const db = await testDb();
    const access = createAccessService(db, admins);
    const a = await seedWorkspace(db);
    const c = await seedWorkspace(db);
    const fromA = await access.invite("bob@vendor.com", "owner-a@vendor.com", a.orgId);

    await expect(access.invite("bob@vendor.com", "owner-c@vendor.com", c.orgId)).rejects.toThrow(InviteUnavailableError);
    await expect(access.invite("owner@example.com", "owner-c@vendor.com", c.orgId)).rejects.toThrow(InviteUnavailableError);
    // Bob's invite still points at A, with the same link.
    expect(await access.invite("bob@vendor.com", "owner-a@vendor.com", a.orgId)).toEqual(fromA);
  });

  it("lets an invited owner create one workspace, once; teammates create none", async () => {
    const db = await testDb();
    const access = createAccessService(db, admins);
    const ws = await seedWorkspace(db);
    await access.invite("ana@vendor.com", "owner@example.com");
    await access.invite("bob@vendor.com", "owner-a@vendor.com", ws.orgId);

    expect(await access.mayCreateWorkspace("ana@vendor.com")).toBe(true);
    // Two create requests at once: only one claim succeeds.
    expect(await Promise.all([access.claimWorkspace("ana@vendor.com"), access.claimWorkspace("ana@vendor.com")])).toEqual(expect.arrayContaining([true, false]));
    expect(await access.mayCreateWorkspace("ana@vendor.com")).toBe(false);
    expect(await access.claimWorkspace("bob@vendor.com")).toBe(false);
    expect(await access.mayCreateWorkspace("bob@vendor.com")).toBe(false);
    expect(await access.mayCreateWorkspace("nobody@vendor.com")).toBe(false);
  });

  it("turns a pending teammate invite into an owner invite when the owner invites that person", async () => {
    const db = await testDb();
    const access = createAccessService(db, admins);
    const ws = await seedWorkspace(db);
    const teammate = await access.invite("bob@vendor.com", "owner-a@vendor.com", ws.orgId);
    const owner = await access.invite("bob@vendor.com", "owner@example.com");
    expect(owner.token).toBe(teammate.token);
    expect(await access.mayCreateWorkspace("bob@vendor.com")).toBe(true);
  });

  it("keeps the invitation record when the workspace that sent it is deleted", async () => {
    const db = await testDb();
    const access = createAccessService(db, admins);
    const ws = await seedWorkspace(db);
    await access.invite("bob@vendor.com", "owner-a@vendor.com", ws.orgId);
    await db.delete(schema.organization).where(eq(schema.organization.id, ws.orgId));
    expect(await access.invites()).toMatchObject([{ email: "bob@vendor.com" }]);
  });

  it("re-inviting an email returns its existing link, and marks the waitlist entry invited", async () => {
    const access = createAccessService(await testDb(), admins);
    await access.joinWaitlist({ email: "ana@vendor.com", company: "Vendor" });
    const first = await access.invite("ana@vendor.com", "owner@example.com");
    const again = await access.invite("ana@vendor.com", "owner@example.com");

    expect(again.token).toBe(first.token);
    expect((await access.waitlist())[0].invited).toBe(true);
    expect(await access.invites()).toMatchObject([{ email: "ana@vendor.com", accepted: false }]);
  });
});

describe("open sign-up", () => {
  it("lets anyone sign up and create one workspace, with no invite", async () => {
    const access = createAccessService(await testDb(), admins, { inviteOnly: false });
    expect(access.inviteOnly).toBe(false);
    expect(await access.canSignUp("anyone@example.com", undefined)).toBe(true);
    expect(await access.mayCreateWorkspace("anyone@example.com")).toBe(true);
    expect(await access.claimWorkspace("anyone@example.com")).toBe(true);
  });
});
