import { NextResponse } from "next/server";
import { z } from "zod";
import { requireEnterprise } from "@/lib/auth";
import { runWorkflow } from "@/lib/engine";
import {
  badRequest,
  conflict,
  internalError,
  notFound,
  parseJsonBody,
  parseUuidParam,
} from "@/lib/http";
import { WorkflowSchema } from "@/lib/schema";
import { resolveStepOutcome, writeAuditLogs } from "@/lib/submissions";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const DecideSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  stepId: z.string().min(1),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireEnterprise(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  const parsedId = parseUuidParam(id, "submission id");
  if (!parsedId.ok) {
    return parsedId.response;
  }

  const body = await parseJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  const parsedBody = DecideSchema.safeParse(body.data);
  if (!parsedBody.success) {
    return badRequest("Invalid decision payload", parsedBody.error.issues);
  }

  const { decision, stepId } = parsedBody.data;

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

    if (submission.status !== "pending" || submission.current_step !== stepId) {
      return conflict("Submission is not pending at the specified step");
    }

    const { data: workflowRow, error: workflowError } = await supabase
      .from("workflows")
      .select()
      .eq("id", submission.workflow_id)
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

    const currentStep = parsedDef.data.steps.find((s) => s.id === stepId);
    if (!currentStep || currentStep.type !== "approval") {
      return conflict("Current step is not an approval step");
    }

    const nextStepId =
      decision === "approve" ? currentStep.onApprove : currentStep.onReject;
    const nextHasRejection =
      Boolean(submission.has_rejection) || decision === "reject";

    const engineResult = runWorkflow(
      parsedDef.data,
      (submission.data ?? {}) as Record<string, unknown>,
      nextStepId
    );
    const outcome = resolveStepOutcome(engineResult.step, nextHasRejection);

    const { data: updated, error: updateError } = await supabase
      .from("submissions")
      .update({
        current_step: outcome.currentStep,
        status: outcome.status,
        has_rejection: nextHasRejection,
      })
      .eq("id", parsedId.id)
      .eq("status", "pending")
      .eq("current_step", stepId)
      .select()
      .maybeSingle();

    if (updateError) {
      console.error("Failed to update submission:", updateError.message);
      return internalError();
    }

    if (!updated) {
      return conflict("Submission state changed concurrently");
    }

    const auditEvents = [`decision:${decision}:${stepId}`];
    if (outcome.status !== "pending") {
      auditEvents.push(`status:${outcome.status}`);
    }
    await writeAuditLogs(supabase, parsedId.id, auditEvents);

    return NextResponse.json(updated, { status: 200 });
  } catch (err) {
    console.error("POST /api/submissions/[id]/decide error:", err);
    return internalError();
  }
}
