import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { runWorkflow } from "@/lib/engine";
import {
  badRequest,
  forbidden,
  internalError,
  notFound,
  parseJsonBody,
} from "@/lib/http";
import { WorkflowSchema } from "@/lib/schema";
import {
  resolveStepOutcome,
  validateSubmissionData,
  writeAuditLogs,
} from "@/lib/submissions";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const CreateSubmissionSchema = z.object({
  workflowId: z.string().uuid(),
  data: z.record(z.unknown()),
});

const StatusFilterSchema = z.enum(["pending", "approved", "rejected"]);
const SubmittedByFilterSchema = z.string().trim().min(1);

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  const body = await parseJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  const parsedBody = CreateSubmissionSchema.safeParse(body.data);
  if (!parsedBody.success) {
    return badRequest("Invalid submission payload", parsedBody.error.issues);
  }

  try {
    const supabase = getSupabaseServerClient();
    const { data: workflowRow, error: workflowError } = await supabase
      .from("workflows")
      .select()
      .eq("id", parsedBody.data.workflowId)
      .maybeSingle();

    if (workflowError) {
      console.error("Failed to fetch workflow:", workflowError.message);
      return internalError();
    }

    if (!workflowRow) {
      return notFound("Workflow not found");
    }

    const parsedDef = WorkflowSchema.safeParse(workflowRow.definition);
    if (!parsedDef.success) {
      console.error("Stored workflow definition is invalid");
      return internalError();
    }

    const fieldCheck = validateSubmissionData(
      parsedDef.data.fields,
      parsedBody.data.data
    );
    if (!fieldCheck.valid) {
      return badRequest("Invalid submission data", fieldCheck.errors);
    }

    const engineResult = runWorkflow(parsedDef.data, parsedBody.data.data);
    const outcome = resolveStepOutcome(engineResult.step, false);

    const { data: submission, error: insertError } = await supabase
      .from("submissions")
      .insert({
        workflow_id: parsedBody.data.workflowId,
        data: parsedBody.data.data,
        current_step: outcome.currentStep,
        status: outcome.status,
        has_rejection: false,
        submitted_by: auth.user.identity,
      })
      .select()
      .single();

    if (insertError || !submission) {
      console.error("Failed to insert submission:", insertError?.message);
      return internalError();
    }

    const auditEvents = ["submitted"];
    if (outcome.status !== "pending") {
      auditEvents.push(`status:${outcome.status}`);
    }
    await writeAuditLogs(supabase, submission.id, auditEvents);

    return NextResponse.json(submission, { status: 201 });
  } catch (err) {
    console.error("POST /api/submissions error:", err);
    return internalError();
  }
}

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status");
  const submittedByParam = searchParams.get("submitted_by");

  let statusFilter: z.infer<typeof StatusFilterSchema> | undefined;
  if (statusParam !== null) {
    const parsedStatus = StatusFilterSchema.safeParse(statusParam);
    if (!parsedStatus.success) {
      return badRequest("Invalid status filter");
    }
    statusFilter = parsedStatus.data;
  }

  let submittedByFilter: string | undefined;
  if (submittedByParam !== null) {
    const parsedSubmittedBy =
      SubmittedByFilterSchema.safeParse(submittedByParam);
    if (!parsedSubmittedBy.success) {
      return badRequest("Invalid submitted_by filter");
    }
    submittedByFilter = parsedSubmittedBy.data;
  }

  try {
    const supabase = getSupabaseServerClient();
    let query = supabase
      .from("submissions")
      .select()
      .order("created_at", { ascending: false });

    if (statusFilter) {
      query = query.eq("status", statusFilter);
    }

    if (auth.user.isEnterprise) {
      if (submittedByFilter) {
        query = query.eq("submitted_by", submittedByFilter);
      }
    } else {
      if (submittedByFilter && submittedByFilter !== auth.user.identity) {
        return forbidden("You can only view your own submissions");
      }
      query = query.eq("submitted_by", auth.user.identity);
    }

    const { data, error } = await query;
    if (error) {
      console.error("Failed to fetch submissions:", error.message);
      return internalError();
    }

    return NextResponse.json(data ?? [], { status: 200 });
  } catch (err) {
    console.error("GET /api/submissions error:", err);
    return internalError();
  }
}
