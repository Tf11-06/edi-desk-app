import { z } from "zod";

/** Which stored documents an export or send covers: chosen ids, or everything (optionally one document type). */
export const selectionSchema = z.union([
  z.object({ ids: z.array(z.string()).min(1).max(5000) }),
  z.object({ all: z.literal(true), transactionSet: z.string().max(10).optional() }),
]);
