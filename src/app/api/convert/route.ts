import { NextResponse } from "next/server";
import { rejectForeignOrigin } from "@/lib/server/request-guard";
import { getActor, workspace } from "@/lib/server/session";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_FILES = 100;
const MAX_BYTES = 10 * 1024 * 1024;
// Checked before the body is read, so an oversized upload is never buffered.
const MAX_REQUEST_BYTES = 150 * 1024 * 1024;

export async function POST(request: Request) {
  const refused = rejectForeignOrigin(request);
  if (refused) return refused;
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: "Sign in to convert documents." }, { status: 401 });
  const length = Number(request.headers.get("content-length") ?? NaN);
  if (!Number.isFinite(length)) return NextResponse.json({ error: "Upload size is missing." }, { status: 411 });
  if (length > MAX_REQUEST_BYTES) return NextResponse.json({ error: "That batch is over 150 MB. Upload it in smaller batches." }, { status: 413 });

  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return NextResponse.json({ error: "Upload the files as a form." }, { status: 415 });
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "The upload didn't come through whole. Try again." }, { status: 400 });
  }
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) return NextResponse.json({ error: "No files uploaded." }, { status: 400 });
  if (files.length > MAX_FILES) return NextResponse.json({ error: `Upload at most ${MAX_FILES} files at a time.` }, { status: 400 });
  const tooBig = files.find((f) => f.size > MAX_BYTES);
  if (tooBig) return NextResponse.json({ error: `${tooBig.name} is larger than 10 MB.` }, { status: 400 });

  const uploads = await Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
  const results = await workspace.convert(actor, uploads);
  return NextResponse.json({ results, usage: await workspace.usage(actor.orgId) });
}
