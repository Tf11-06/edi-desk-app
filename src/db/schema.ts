import { boolean, index, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { organization, user } from "./auth-schema";
import type { ParsedDocument } from "@/lib/parsing/types";

export * from "./auth-schema";

// Timestamps have no zone and are read back as UTC. The app supplies them, because
// the database's own now() writes local time wherever its timezone isn't UTC.
const now = () => new Date();

/**
 * A converted document. The PDF itself is never stored, only what was read
 * from it, so a workspace's history holds no customer files.
 */
export const document = pgTable(
  "document",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    organizationId: text("organization_id").notNull().references(() => organization.id, { onDelete: "cascade" }),
    uploadedBy: text("uploaded_by").references(() => user.id, { onDelete: "set null" }),
    fileName: text("file_name").notNull(),
    kind: text("kind").$type<ParsedDocument["type"]>().notNull(),
    transactionSet: text("transaction_set"),
    documentNumber: text("document_number"),
    tradingPartner: text("trading_partner"),
    amount: numeric("amount", { precision: 14, scale: 2, mode: "number" }),
    pageCount: integer("page_count").notNull(),
    result: jsonb("result").$type<ParsedDocument>().notNull(),
    createdAt: timestamp("created_at").defaultNow().$defaultFn(now).notNull(),
  },
  (t) => [index("document_org_created_idx").on(t.organizationId, t.createdAt)],
);

/** Billing state per workspace. Stripe ids are filled in once checkout exists. */
export const subscription = pgTable("subscription", {
  organizationId: text("organization_id").primaryKey().references(() => organization.id, { onDelete: "cascade" }),
  plan: text("plan").$type<"free" | "pro" | "business">().notNull().default("free"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  updatedAt: timestamp("updated_at").defaultNow().$defaultFn(now).notNull(),
});

/**
 * The Google spreadsheet each person sends a workspace's rows to. Per person,
 * because the drive.file scope only lets the app reach spreadsheets that
 * person's own connection created.
 */
export const sheetDestination = pgTable(
  "sheet_destination",
  {
    organizationId: text("organization_id").notNull().references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    spreadsheetId: text("spreadsheet_id").notNull(),
    spreadsheetUrl: text("spreadsheet_url").notNull(),
    spreadsheetTitle: text("spreadsheet_title"),
    updatedAt: timestamp("updated_at").defaultNow().$defaultFn(now).notNull(),
  },
  (t) => [primaryKey({ columns: [t.organizationId, t.userId] })],
);

/** People who asked for early access from the public site. */
export const waitlistEntry = pgTable("waitlist_entry", {
  email: text("email").primaryKey(),
  company: text("company").notNull(),
  /** Which retailers take deductions from them, in their words. */
  retailers: text("retailers"),
  /** Roughly how many deduction documents a month, in their words. */
  monthlyVolume: text("monthly_volume"),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().$defaultFn(now).notNull(),
});

/** An invitation to create an account. The link carries the token; the email must match. */
export const invite = pgTable("invite", {
  token: text("token").primaryKey().$defaultFn(() => crypto.randomUUID().replace(/-/g, "")),
  email: text("email").notNull().unique(),
  invitedBy: text("invited_by").notNull(),
  /** Set when a teammate is invited into an existing workspace; they join it on sign-up. */
  organizationId: text("organization_id").references(() => organization.id, { onDelete: "set null" }),
  /** Invited as a teammate; stays true after that workspace is deleted. Teammates never create workspaces. */
  teammate: boolean("teammate").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().$defaultFn(now).notNull(),
  acceptedAt: timestamp("accepted_at"),
  /** An owner invite allows creating one workspace, once; set when they do. */
  workspaceCreatedAt: timestamp("workspace_created_at"),
});

/** Documents converted per workspace per calendar month (UTC), kept apart from history so deleting rows doesn't reset it. */
export const monthlyUsage = pgTable(
  "monthly_usage",
  {
    organizationId: text("organization_id").notNull().references(() => organization.id, { onDelete: "cascade" }),
    month: text("month").notNull(), // YYYY-MM
    documents: integer("documents").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.organizationId, t.month] })],
);

/**
 * Documents turned away for lack of a parser: only the file name and the
 * document's first line of text, to see which form to support next.
 */
export const unsupportedDocument = pgTable("unsupported_document", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  organizationId: text("organization_id").notNull().references(() => organization.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  title: text("title").notNull(),
  createdAt: timestamp("created_at").defaultNow().$defaultFn(now).notNull(),
});
