import { z } from "zod";
import { access, INVITE_ONLY } from "@/lib/server/access";
import { readJson, rejectForeignOrigin } from "@/lib/server/request-guard";

const body = z.object({
  email: z.string().trim().email().max(254),
  company: z.string().trim().min(1).max(200),
  retailers: z.string().trim().max(300).optional(),
  monthlyVolume: z.string().trim().max(100).optional(),
  note: z.string().trim().max(1000).optional(),
  // Left empty by people; bots fill every field.
  website: z.string().optional(),
});

export async function POST(request: Request) {
  // The waitlist only exists in invite-only mode.
  if (!INVITE_ONLY) return Response.json({ error: "Not found" }, { status: 404 });
  const refused = rejectForeignOrigin(request);
  if (refused) return refused;
  const json = await readJson(request, 10_000);
  if ("error" in json) return json.error;
  const parsed = body.safeParse(json.body);
  if (!parsed.success) return Response.json({ error: "Enter a work email and your company name." }, { status: 400 });
  const { email, company, retailers, monthlyVolume, note, website } = parsed.data;
  // Answer bots the same way as people, but keep them off the list.
  if (website) return Response.json({ ok: true });
  await access.joinWaitlist({ email, company, retailers, monthlyVolume, note });
  return Response.json({ ok: true });
}
