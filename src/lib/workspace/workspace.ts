import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";
import type { ConvertedFile } from "../export/table";
import { parseDocument } from "../parsing/parse-document";
import { PdfUnreadableError } from "../parsing/pdf-text";
import type { ParsedDocument } from "../parsing/types";
import { checkTotals, type TotalsCheck } from "../parsing/totals";
import { summarize } from "../parsing/summary";
import { PLANS, type Plan } from "./plans";

type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const NO_TEXT = "This PDF has no readable text, so it may be a scan. Download it from the retailer portal instead.";
export const UNSUPPORTED = "This document type isn't supported yet. It's been noted, and the forms people send most get added first.";

export type Actor = { orgId: string; userId: string };
export type Upload = { name: string; bytes: Uint8Array };
export type ConvertResult =
  | { status: "converted"; id: string; fileName: string; parsed: ParsedDocument }
  | { status: "failed"; fileName: string; error: string }
  | { status: "over-limit"; fileName: string };

export type ExportSelection = { ids: string[] } | { all: true; transactionSet?: string };

export type HistoryRow = {
  id: string;
  fileName: string;
  kind: ParsedDocument["type"];
  transactionSet: string | null;
  documentNumber: string | null;
  tradingPartner: string | null;
  amount: number | null;
  createdAt: Date;
  check: TotalsCheck;
  duplicate: boolean;
};

// Reading is CPU-bound; a few at a time keeps one big batch from starving other requests.
const CONCURRENCY = 4;

export function createWorkspaceService(db: Db) {
  async function usage(orgId: string) {
    const [sub] = await db.select().from(schema.subscription).where(eq(schema.subscription.organizationId, orgId));
    const plan: Plan = sub?.plan ?? "free";
    const [row] = await db
      .select({ documents: schema.monthlyUsage.documents })
      .from(schema.monthlyUsage)
      .where(and(eq(schema.monthlyUsage.organizationId, orgId), eq(schema.monthlyUsage.month, currentMonth())));
    return { plan, used: row?.documents ?? 0, limit: PLANS[plan].documentsPerMonth };
  }

  async function convert(actor: Actor, uploads: Upload[]): Promise<ConvertResult[]> {
    const { limit } = await usage(actor.orgId);
    const results: ConvertResult[] = new Array(uploads.length);

    let next = 0;
    async function worker() {
      while (next < uploads.length) {
        const i = next++;
        const upload = uploads[i];
        if (!(await reserve(actor.orgId, limit))) {
          results[i] = { status: "over-limit", fileName: upload.name };
          continue;
        }
        try {
          results[i] = await convertOne(actor, upload);
        } catch (err) {
          // One bad file must not sink the batch; the rest keep going.
          console.error(`convert failed for ${upload.name}`, err);
          results[i] = { status: "failed", fileName: upload.name, error: "Something went wrong reading this file. Try it again on its own." };
        }
        if (results[i].status !== "converted") await release(actor.orgId);
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, uploads.length) }, worker));
    return results;
  }

  /** Take one document from this month's allowance, atomically, so parallel batches can't overshoot it. */
  async function reserve(orgId: string, limit: number) {
    const month = currentMonth();
    await db.insert(schema.monthlyUsage).values({ organizationId: orgId, month, documents: 0 }).onConflictDoNothing();
    const taken = await db
      .update(schema.monthlyUsage)
      .set({ documents: sql`${schema.monthlyUsage.documents} + 1` })
      .where(and(eq(schema.monthlyUsage.organizationId, orgId), eq(schema.monthlyUsage.month, month), lt(schema.monthlyUsage.documents, limit)))
      .returning({ documents: schema.monthlyUsage.documents });
    return taken.length > 0;
  }

  async function release(orgId: string) {
    await db
      .update(schema.monthlyUsage)
      .set({ documents: sql`greatest(${schema.monthlyUsage.documents} - 1, 0)` })
      .where(and(eq(schema.monthlyUsage.organizationId, orgId), eq(schema.monthlyUsage.month, currentMonth())));
  }

  async function convertOne(actor: Actor, upload: Upload): Promise<ConvertResult> {
    let parsed: ParsedDocument;
    try {
      parsed = await parseDocument(upload.bytes);
    } catch (err) {
      if (err instanceof PdfUnreadableError) return { status: "failed", fileName: upload.name, error: "This file isn't a readable PDF." };
      throw err;
    }
    if (parsed.type === "unknown") {
      const title = parsed.text.split("\n").map((l) => l.trim()).find(Boolean);
      if (!title) return { status: "failed", fileName: upload.name, error: NO_TEXT };
      await db.insert(schema.unsupportedDocument).values({ organizationId: actor.orgId, fileName: upload.name, title: title.slice(0, 120) });
      return { status: "failed", fileName: upload.name, error: UNSUPPORTED };
    }
    const [row] = await db
      .insert(schema.document)
      .values({ organizationId: actor.orgId, uploadedBy: actor.userId, fileName: upload.name, pageCount: parsed.pageCount, result: parsed, ...summarize(parsed) })
      .returning({ id: schema.document.id });
    return { status: "converted", id: row.id, fileName: upload.name, parsed };
  }

  async function history(orgId: string, limit = 200): Promise<HistoryRow[]> {
    const rows = await db
      .select({
        id: schema.document.id,
        fileName: schema.document.fileName,
        kind: schema.document.kind,
        transactionSet: schema.document.transactionSet,
        documentNumber: schema.document.documentNumber,
        tradingPartner: schema.document.tradingPartner,
        amount: schema.document.amount,
        createdAt: schema.document.createdAt,
        result: schema.document.result,
        // Same type, number and total anywhere in the workspace, not just in the rows returned.
        copies: sql<number>`(count(*) over (partition by ${schema.document.transactionSet}, ${schema.document.documentNumber}, ${schema.document.amount}))::int`,
      })
      .from(schema.document)
      .where(eq(schema.document.organizationId, orgId))
      .orderBy(desc(schema.document.createdAt))
      .limit(limit);
    return rows.map(({ result, copies, ...row }) => ({ ...row, check: checkTotals(result), duplicate: !!row.documentNumber && copies > 1 }));
  }

  /** Stored documents for export: the chosen ones, or all of them (optionally one document type). */
  async function forExport(orgId: string, selection: ExportSelection): Promise<ConvertedFile[]> {
    if ("ids" in selection && selection.ids.length === 0) return [];
    const scope =
      "ids" in selection
        ? inArray(schema.document.id, selection.ids)
        : selection.transactionSet
          ? eq(schema.document.transactionSet, selection.transactionSet)
          : undefined;
    return db
      .select({ fileName: schema.document.fileName, parsed: schema.document.result })
      .from(schema.document)
      .where(and(eq(schema.document.organizationId, orgId), scope))
      .orderBy(schema.document.createdAt);
  }

  async function counts(orgId: string) {
    const rows = await db
      .select({ set: schema.document.transactionSet, n: sql<number>`count(*)::int` })
      .from(schema.document)
      .where(eq(schema.document.organizationId, orgId))
      .groupBy(schema.document.transactionSet);
    const byType = Object.fromEntries(rows.filter((r) => r.set).map((r) => [r.set!, r.n]));
    return { total: rows.reduce((t, r) => t + r.n, 0), byType };
  }

  async function deleteDocuments(orgId: string, ids: string[]) {
    if (ids.length === 0) return 0;
    const deleted = await db
      .delete(schema.document)
      .where(and(eq(schema.document.organizationId, orgId), inArray(schema.document.id, ids)))
      .returning({ id: schema.document.id });
    return deleted.length;
  }

  async function isMember(orgId: string, userId: string) {
    const [row] = await db
      .select({ id: schema.member.id })
      .from(schema.member)
      .where(and(eq(schema.member.organizationId, orgId), eq(schema.member.userId, userId)));
    return !!row;
  }

  /** Which unsupported forms people tried to convert, most requested first. Across all workspaces, for the owner. */
  async function unsupportedSummary() {
    const rows = await db
      .select({ title: schema.unsupportedDocument.title, count: sql<number>`count(*)::int`, workspaces: sql<number>`count(distinct ${schema.unsupportedDocument.organizationId})::int` })
      .from(schema.unsupportedDocument)
      .groupBy(schema.unsupportedDocument.title)
      .orderBy(desc(sql`count(*)`))
      .limit(50);
    return rows;
  }

  /** The workspace someone joined first, if any. */
  async function firstWorkspace(userId: string) {
    const [row] = await db
      .select({ organizationId: schema.member.organizationId })
      .from(schema.member)
      .where(eq(schema.member.userId, userId))
      .orderBy(schema.member.createdAt)
      .limit(1);
    return row?.organizationId ?? null;
  }

  return { usage, convert, history, counts, forExport, deleteDocuments, isMember, firstWorkspace, unsupportedSummary };
}

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}
