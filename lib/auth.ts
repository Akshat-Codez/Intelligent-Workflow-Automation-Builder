import "server-only";
import type { NextResponse } from "next/server";
import { forbidden, unauthorized } from "./http";
import { getSupabaseServerClient } from "./supabase/server";

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  identity: string;
  role: string;
  isEnterprise: boolean;
}

export type AuthResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse };

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

export async function requireAuth(request: Request): Promise<AuthResult> {
  if (process.env.DEMO_AUTH_BYPASS === "true") {
    return {
      ok: true,
      user: {
        id: "demo-enterprise",
        email: "demo@northstar.local",
        identity: "demo@northstar.local",
        role: "enterprise",
        isEnterprise: true,
      },
    };
  }

  const token = extractBearerToken(request);
  if (!token) {
    return { ok: false, response: unauthorized() };
  }

  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      return { ok: false, response: unauthorized() };
    }

    const rawRole = data.user.app_metadata?.role;
    const role = typeof rawRole === "string" && rawRole.length > 0 ? rawRole : "personal";
    const email = data.user.email ?? null;
    const identity = email ?? data.user.id;

    return {
      ok: true,
      user: {
        id: data.user.id,
        email,
        identity,
        role,
        isEnterprise: role === "enterprise",
      },
    };
  } catch (err) {
    console.error("Auth verification error:", err);
    return { ok: false, response: unauthorized() };
  }
}

export async function requireEnterprise(request: Request): Promise<AuthResult> {
  const auth = await requireAuth(request);
  if (!auth.ok) {
    return auth;
  }
  if (!auth.user.isEnterprise) {
    return { ok: false, response: forbidden("Enterprise role required") };
  }
  return auth;
}
