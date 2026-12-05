import { NextResponse } from "next/server";
import { z } from "zod";

const UuidSchema = z.string().uuid();

export function badRequest(message: string, details?: unknown): NextResponse {
  return NextResponse.json(
    details !== undefined ? { error: message, details } : { error: message },
    { status: 400 }
  );
}

export function unauthorized(message = "Unauthorized"): NextResponse {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function forbidden(message = "Forbidden"): NextResponse {
  return NextResponse.json({ error: message }, { status: 403 });
}

export function notFound(message = "Not found"): NextResponse {
  return NextResponse.json({ error: message }, { status: 404 });
}

export function conflict(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 409 });
}

export function internalError(): NextResponse {
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function parseJsonBody(
  request: Request
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return { ok: false, response: badRequest("Invalid JSON body") };
  }
}

export function parseUuidParam(
  value: string,
  label = "id"
): { ok: true; id: string } | { ok: false; response: NextResponse } {
  const parsed = UuidSchema.safeParse(value);
  if (!parsed.success) {
    return { ok: false, response: badRequest(`Invalid ${label}`) };
  }
  return { ok: true, id: parsed.data };
}
