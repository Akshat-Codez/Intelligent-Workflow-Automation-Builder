import { NextResponse } from "next/server";
import { getActiveAiProvider } from "@/lib/ai";

export const dynamic = "force-dynamic";

export async function GET() {
  const activeAiProvider = getActiveAiProvider();
  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()
  );
  const openaiConfigured = Boolean(process.env.OPENAI_API_KEY?.trim());
  const supabaseConfigured = Boolean(
    (process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim()) &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SUPABASE_SECRET_KEY?.trim())
  );

  return NextResponse.json({
    ok: true,
    service: "agent-core",
    ready: Boolean(activeAiProvider) && supabaseConfigured,
    activeAiProvider,
    env: {
      geminiConfigured,
      openaiConfigured,
      supabaseConfigured,
    },
    timestamp: new Date().toISOString(),
  });
}
