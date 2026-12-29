import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { makePdf } from "@/test/make-pdf";
import { sample812 } from "@/test/sample-812";
import { seedWorkspace, testDb } from "@/test/test-db";
import * as schema from "@/db/schema";
import { createWorkspaceService, NO_TEXT, UNSUPPORTED } from "./workspace";

const pdf = (name: string) => ({ name, bytes: sample812({ invoice: "9001", amount: "25.00" }) });

describe("workspace conversions", () => {
  it("stores what was read and lists it newest first, scoped to the workspace", async () => {
    const db = await testDb();
    const a = await seedWorkspace(db);
    const b = await seedWorkspace(db);
    const service = createWorkspaceService(db);

    const results = await service.convert(a, [pdf("one.pdf"), pdf("two.pdf")]);
    expect(results.map((r) => r.status)).toEqual(["converted", "converted"]);

    const history = await service.history(a.orgId);
    expect(history.map((d) => d.fileName).sort()).toEqual(["one.pdf", "two.pdf"]);
    expect(history[0]).toMatchObject({ transactionSet: "812", documentNumber: "9001", amount: 25.00, check: { status: "match" } });
    expect(await service.history(b.orgId)).toEqual([]);
  });

  it("records when a document was converted, whatever timezone the database is in", async () => {
    const db = await testDb();
    await db.execute(sql`set timezone to 'Asia/Tokyo'`);
    const ws = await seedWorkspace(db);
    const service = createWorkspaceService(db);

    await service.convert(ws, [pdf("one.pdf")]);
    const [row] = await service.history(ws.orgId);
    expect(Math.abs(Date.now() - row.createdAt.getTime())).toBeLessThan(60_000);
  });

  it("stops converting once the plan's monthly document allowance is used", async () => {
    const db = await testDb();
    const ws = await seedWorkspace(db, "free");
    const service = createWorkspaceService(db);
    const { limit } = await service.usage(ws.orgId);
    // Start the month two documents short of the limit.
    await db.insert(schema.monthlyUsage).values({ organizationId: ws.orgId, month: new Date().toISOString().slice(0, 7), documents: limit - 2 });

    const results = await service.convert(ws, [pdf("a.pdf"), pdf("b.pdf"), pdf("c.pdf"), pdf("d.pdf")]);

    expect(results.map((r) => r.status)).toEqual(["converted", "converted", "over-limit", "over-limit"]);
    expect(await service.usage(ws.orgId)).toMatchObject({ used: limit, limit });
  });

  it("reports unreadable files without storing them or counting them", async () => {
    const db = await testDb();
    const ws = await seedWorkspace(db);
    const service = createWorkspaceService(db);

    const [result] = await service.convert(ws, [{ name: "notes.txt", bytes: new TextEncoder().encode("hello") }]);
    expect(result).toMatchObject({ status: "failed", fileName: "notes.txt" });
    expect((await service.usage(ws.orgId)).used).toBe(0);
  });

  it("turns away document types it has no parser for, without counting them", async () => {
    const db = await testDb();
    const ws = await seedWorkspace(db);
    const service = createWorkspaceService(db);

    const [result] = await service.convert(ws, [{ name: "invoice.pdf", bytes: makePdf(["INVOICE 810", "Total 120.00"]) }]);
    expect(result).toEqual({ status: "failed", fileName: "invoice.pdf", error: UNSUPPORTED });
    expect((await service.usage(ws.orgId)).used).toBe(0);
    // Each rejection is a vote for the next parser to build.
    expect(await service.unsupportedSummary()).toMatchObject([{ title: "INVOICE 810", count: 1 }]);
  });

  it("reports a file that breaks the reader as failed instead of failing the whole batch", async () => {
    const db = await testDb();
    const ws = await seedWorkspace(db);
    const service = createWorkspaceService(db);
    const broken = new TextEncoder().encode("%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF");

    const results = await service.convert(ws, [{ name: "broken.pdf", bytes: broken }, pdf("good.pdf")]);
    expect(results.map((r) => r.status)).toEqual(["failed", "converted"]);
    expect((await service.usage(ws.orgId)).used).toBe(1);
  });

  it("explains that a PDF with no text (a scan) can't be read", async () => {
    const db = await testDb();
    const ws = await seedWorkspace(db);
    const service = createWorkspaceService(db);

    const [result] = await service.convert(ws, [{ name: "scan.pdf", bytes: makePdf([" "]) }]);
    expect(result).toEqual({ status: "failed", fileName: "scan.pdf", error: NO_TEXT });
  });

  it("returns stored documents by id for export, only within the workspace", async () => {
    const db = await testDb();
    const a = await seedWorkspace(db);
    const b = await seedWorkspace(db);
    const service = createWorkspaceService(db);
    const [r] = await service.convert(a, [pdf("one.pdf")]);
    const id = r.status === "converted" ? r.id : "";

    expect((await service.forExport(a.orgId, { ids: [id] })).map((f) => f.fileName)).toEqual(["one.pdf"]);
    expect(await service.forExport(b.orgId, { ids: [id] })).toEqual([]);
  });

  it("deletes documents only within the workspace; the month's count still includes them", async () => {
    const db = await testDb();
    const a = await seedWorkspace(db);
    const b = await seedWorkspace(db);
    const service = createWorkspaceService(db);
    const [ra, rb] = [(await service.convert(a, [pdf("a.pdf")]))[0], (await service.convert(b, [pdf("b.pdf")]))[0]];
    const ids = [ra, rb].map((r) => (r.status === "converted" ? r.id : ""));

    expect(await service.deleteDocuments(a.orgId, ids)).toBe(1);
    expect(await service.history(a.orgId)).toEqual([]);
    expect((await service.history(b.orgId)).map((d) => d.fileName)).toEqual(["b.pdf"]);
    // Deleting history must not hand back allowance, or limits mean nothing.
    expect((await service.usage(a.orgId)).used).toBe(1);
  });

  it("never converts past the allowance, even when batches arrive at the same time", async () => {
    const db = await testDb();
    const ws = await seedWorkspace(db, "free");
    const service = createWorkspaceService(db);
    const { limit } = await service.usage(ws.orgId);
    await db.insert(schema.monthlyUsage).values({ organizationId: ws.orgId, month: new Date().toISOString().slice(0, 7), documents: limit - 3 });

    const batches = await Promise.all([1, 2, 3].map((n) => service.convert(ws, [pdf(`${n}a.pdf`), pdf(`${n}b.pdf`)])));

    expect(batches.flat().filter((r) => r.status === "converted")).toHaveLength(3);
    expect((await service.usage(ws.orgId)).used).toBe(limit);
  });

  it("exports everything in a workspace, or one document type, beyond what history shows", async () => {
    const db = await testDb();
    const ws = await seedWorkspace(db);
    const other = await seedWorkspace(db);
    const service = createWorkspaceService(db);
    await service.convert(ws, [pdf("a.pdf"), pdf("b.pdf"), pdf("c.pdf")]);
    await service.convert(other, [pdf("x.pdf")]);

    expect((await service.forExport(ws.orgId, { all: true })).map((f) => f.fileName).sort()).toEqual(["a.pdf", "b.pdf", "c.pdf"]);
    expect(await service.forExport(ws.orgId, { all: true, transactionSet: "810" })).toEqual([]);
    expect(await service.counts(ws.orgId)).toEqual({ total: 3, byType: { "812": 3 } });
  });

  it("flags a repeated document even when the first copy is older than the rows history shows", async () => {
    const db = await testDb();
    const ws = await seedWorkspace(db);
    const service = createWorkspaceService(db);
    await service.convert(ws, [{ name: "first.pdf", bytes: sample812({ invoice: "7001" }) }]);
    await service.convert(ws, [{ name: "other.pdf", bytes: sample812({ invoice: "7002" }) }]);
    await service.convert(ws, [{ name: "again.pdf", bytes: sample812({ invoice: "7001" }) }]);

    const latestTwo = await service.history(ws.orgId, 2);
    expect(latestTwo.map((d) => [d.fileName, d.duplicate])).toEqual([["again.pdf", true], ["other.pdf", false]]);
  });

  it("knows who belongs to a workspace", async () => {
    const db = await testDb();
    const a = await seedWorkspace(db);
    const b = await seedWorkspace(db);
    const service = createWorkspaceService(db);
    expect(await service.isMember(a.orgId, a.userId)).toBe(true);
    expect(await service.isMember(a.orgId, b.userId)).toBe(false);
  });
});
