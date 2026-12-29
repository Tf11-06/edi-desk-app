import { googleAccessToken, NOT_CONNECTED } from "@/lib/server/google";
import { getActor } from "@/lib/server/session";

/**
 * A short-lived Google access token for the signed-in person, so Google's file
 * picker can show their spreadsheets. It carries only the drive.file scope.
 */
export async function GET() {
  const actor = await getActor();
  if (!actor) return Response.json({ error: "Sign in first." }, { status: 401 });
  const accessToken = await googleAccessToken(actor.userId);
  if (!accessToken) return Response.json(NOT_CONNECTED, { status: 409 });
  return Response.json({ accessToken }, { headers: { "Cache-Control": "no-store" } });
}
