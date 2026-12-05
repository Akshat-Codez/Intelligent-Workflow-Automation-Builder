import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { forbidden, internalError, notFound, parseUuidParam } from "@/lib/http";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  const parsedId = parseUuidParam(id, "submission id");
  if (!parsedId.ok) {
    return parsedId.response;
  }

  try {
    const supabase = getSupabaseServerClient();
    const { data: submission, error: subError } = await supabase
      .from("submissions")
      .select()
      .eq("id", parsedId.id)
      .maybeSingle();

    if (subError) {
      console.error("Failed to fetch submission:", subError.message);
      return internalError();
    }

    if (!submission) {
      return notFound("Submission not found");
    }

    if (!auth.user.isEnterprise && submission.submitted_by !== auth.user.identity) {
      return forbidden("You can only view your own submissions");
    }

    const { data: auditLogs, error: logError } = await supabase
      .from("audit_logs")
      .select()
      .eq("submission_id", parsedId.id)
      .order("created_at", { ascending: true });

    if (logError) {
      console.error("Failed to fetch audit logs:", logError.message);
      return internalError();
    }

    return NextResponse.json(
      {
        ...submission,
        audit_logs: auditLogs ?? [],
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("GET /api/submissions/[id] error:", err);
    return internalError();
  }
}
