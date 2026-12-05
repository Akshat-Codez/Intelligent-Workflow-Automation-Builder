import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const openaiConfigured = Boolean(process.env.OPENAI_API_KEY);
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  return NextResponse.json({
    ok: true,
    service: "agent-core",
    ready: openaiConfigured && supabaseConfigured,
    env: {
      openaiConfigured,
      supabaseConfigured,
    },
    timestamp: new Date().toISOString(),
  });
}
