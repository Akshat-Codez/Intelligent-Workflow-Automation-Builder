import { NextResponse } from "next/server";
import { z } from "zod";
import { runCompileAgentLoop } from "@/lib/agent-compile";
import { requireEnterprise } from "@/lib/auth";
import { badRequest, internalError, parseJsonBody } from "@/lib/http";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const CompileRequestSchema = z.object({
  prompt: z.string().trim().min(5).max(4000),
  answers: z.record(z.string().trim().min(1)).optional(),
});

export async function POST(request: Request) {
  const auth = await requireEnterprise(request);
  if (!auth.ok) {
    return auth.response;
  }

  const body = await parseJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  const parsed = CompileRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return badRequest("Invalid prompt payload", parsed.error.issues);
  }

  try {
    const outcome = await runCompileAgentLoop({
      prompt: parsed.data.prompt,
      answers: parsed.data.answers,
    });

    const runId = crypto.randomUUID();
    try {
      const supabase = getSupabaseServerClient();
      const rows = outcome.trace.map((item) => ({
        run_id: runId,
        agent: item.agent,
        action: item.action,
        result: {
          ...item.result,
          ...(item.attempt !== undefined ? { attempt: item.attempt } : {}),
        },
      }));
      if (rows.length > 0) {
        const { error: traceError } = await supabase
          .from("agent_traces")
          .insert(rows);
        if (traceError) {
          console.error("Failed to insert agent traces:", traceError.message);
        }
      }
    } catch (traceErr) {
      console.error("Failed to record agent traces:", traceErr);
    }

    return NextResponse.json(
      {
        runId,
        ...outcome,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("POST /api/compile error:", err);
    const msg = err instanceof Error ? err.message : "";
    if (msg.startsWith("AI request")) {
      return NextResponse.json(
        { error: "AI compiler request failed or timed out. Please retry." },
        { status: 502 }
      );
    }
    return internalError();
  }
}
