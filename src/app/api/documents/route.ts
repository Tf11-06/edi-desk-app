import { z } from "zod";
import { readJson, rejectForeignOrigin } from "@/lib/server/request-guard";
import { getActor, workspace } from "@/lib/server/session";

const body = z.object({ ids: z.array(z.string()).min(1).max(5000) });

/** Delete converted documents from this workspace's history. */
export async function DELETE(request: Request) {
  const refused = rejectForeignOrigin(request);
  if (refused) return refused;
  const actor = await getActor();
  if (!actor) return Response.json({ error: "Sign in first." }, { status: 401 });
  const json = await readJson(request);
  if ("error" in json) return json.error;
  const parsed = body.safeParse(json.body);
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const deleted = await workspace.deleteDocuments(actor.orgId, parsed.data.ids);
  return Response.json({ deleted });
}
