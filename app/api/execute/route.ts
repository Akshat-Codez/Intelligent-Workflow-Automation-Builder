import { NextResponse } from "next/server";
import { z } from "zod";
import { draftConfirmationMessage } from "@/lib/ai";
import { requireAuth } from "@/lib/auth";
import { runWorkflow } from "@/lib/engine";
import { badRequest, internalError, notFound, parseJsonBody } from "@/lib/http";
import { WorkflowSchema } from "@/lib/schema";
import {
  resolveStepOutcome,
  validateSubmissionData,
  writeAuditLogs,
} from "@/lib/submissions";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const ExecuteSchema = z.object({
  workflowId: z.string().uuid(),
  data: z.record(z.unknown()),
});

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  const body = await parseJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  const parsed = ExecuteSchema.safeParse(body.data);
  if (!parsed.success) {
    return badRequest("Invalid execute payload", parsed.error.issues);
  }

  try {
    const supabase = getSupabaseServerClient();
    const { data: workflowRow, error: workflowError } = await supabase
      .from("workflows")
      .select()
      .eq("id", parsed.data.workflowId)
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
      parsed.data.data
    );
    if (!fieldCheck.valid) {
      return badRequest("Invalid submission data", fieldCheck.errors);
    }

    const engineResult = runWorkflow(parsedDef.data, parsed.data.data);
    const outcome = resolveStepOutcome(engineResult.step, false);

    const { data: submission, error: insertError } = await supabase
      .from("submissions")
      .insert({
        workflow_id: parsed.data.workflowId,
        data: parsed.data.data,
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

    const auditEvents = [
      "submitted",
      ...engineResult.trace.map((entry) =>
        entry.branch
          ? `evaluated:${entry.stepId}:${entry.branch}`
          : `reached:${entry.stepId}`
      ),
    ];
    if (outcome.status !== "pending") {
      auditEvents.push(`status:${outcome.status}`);
    }
    await writeAuditLogs(supabase, submission.id, auditEvents);

    const finalMessage =
      outcome.status !== "pending"
        ? await draftConfirmationMessage({
            workflowTitle: parsedDef.data.title,
            status: outcome.status,
            data: parsed.data.data,
          })
        : null;

    return NextResponse.json(
      {
        submission,
        trace: engineResult.trace,
        finalMessage,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/execute error:", err);
    return internalError();
  }
}
