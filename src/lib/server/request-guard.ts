/**
 * Checks for the app's own JSON and upload routes. Session cookies are
 * SameSite=Lax already; this also refuses requests whose Origin isn't the app.
 */
export function rejectForeignOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  const allowed = new Set([new URL(request.url).origin]);
  if (process.env.BETTER_AUTH_URL) allowed.add(new URL(process.env.BETTER_AUTH_URL).origin);
  return allowed.has(origin) ? null : Response.json({ error: "Cross-site request refused." }, { status: 403 });
}

/** Reads a JSON body, refusing other content types and anything over `maxBytes`. */
export async function readJson(request: Request, maxBytes = 1_000_000): Promise<{ body: unknown } | { error: Response }> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return { error: Response.json({ error: "Send JSON." }, { status: 415 }) };
  }
  // Without a declared length (a chunked body) the size can't be checked before reading, so refuse it.
  const length = Number(request.headers.get("content-length") ?? NaN);
  if (!Number.isFinite(length)) return { error: Response.json({ error: "Request size is missing." }, { status: 411 }) };
  if (length > maxBytes) return { error: Response.json({ error: "Request is too large." }, { status: 413 }) };
  try {
    return { body: await request.json() };
  } catch {
    return { error: Response.json({ error: "Invalid JSON." }, { status: 400 }) };
  }
}
