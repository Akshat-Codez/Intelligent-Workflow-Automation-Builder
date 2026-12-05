import { NextResponse } from "next/server";
import { z } from "zod";
import { db, trace } from "@/lib/db";
import { Workflow } from "@/lib/engine/schema";
import { resumeExecution, type ExecutionState } from "@/lib/engine/executor";

const ApproveBody = z.object({
  decision: z.enum(["approve", "reject"]),
  comment: z.string().max(1000).optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rawBody = await req.json().catch(() => null);
  const parsedBody = ApproveBody.safeParse(rawBody);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: 'decision must be "approve" or "reject"' },
      { status: 400 }
    );
  }

  const { data: execution } = await db
    .from("workflow_executions")
    .select("*")
    .eq("id", id)
    .single();

  if (!execution) {
    return NextResponse.json({ error: "Execution not found" }, { status: 404 });
  }

  if (execution.status !== "waiting_approval") {
    return NextResponse.json(
      { error: `Execution is "${execution.status}", not waiting for approval` },
      { status: 409 }
    );
  }

  const { data: run } = await db
    .from("workflow_runs")
    .select("workflow")
    .eq("id", execution.run_id)
    .single();

  const wfParsed = Workflow.safeParse(run?.workflow);
  if (!wfParsed.success) {
    return NextResponse.json({ error: "Workflow definition not found" }, { status: 422 });
  }

  const storedContext = (execution.context ?? {}) as {
    input?: Record<string, unknown>;
    branchOverrides?: Record<string, string>;
  };

  const currentState: ExecutionState = {
    status: execution.status,
    currentNodeId: execution.current_node_id,
    context: storedContext.input ?? {},
    branchOverrides: storedContext.branchOverrides ?? {},
    history: Array.isArray(execution.history) ? execution.history : [],
  };

  const nextState = resumeExecution(
    wfParsed.data,
    currentState,
    parsedBody.data.decision,
    parsedBody.data.comment
  );

  // Mark pending approval row as decided
  await db
    .from("execution_approvals")
    .update({
      decision: parsedBody.data.decision === "approve" ? "approved" : "rejected",
      comment: parsedBody.data.comment ?? null,
      decided_at: new Date().toISOString(),
    })
    .eq("execution_id", id)
    .eq("decision", "pending");

  // If execution paused at a subsequent approval node, insert a new pending approval
  let nextApproval = null;
  if (nextState.status === "waiting_approval" && nextState.pendingApproval) {
    const { data: approval } = await db
      .from("execution_approvals")
      .insert({
        execution_id: id,
        node_id: nextState.pendingApproval.nodeId,
        role: nextState.pendingApproval.role,
        rule: nextState.pendingApproval.rule,
        summary: nextState.pendingApproval.summary,
      })
      .select("*")
      .single();
    nextApproval = approval ?? null;
  }

  const { data: updatedExecution } = await db
    .from("workflow_executions")
    .update({
      status: nextState.status,
      current_node_id: nextState.currentNodeId,
      history: nextState.history,
      error: nextState.error ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  await trace(execution.run_id, "executor", "resume", {
    executionId: id,
    decision: parsedBody.data.decision,
    nextStatus: nextState.status,
    currentNodeId: nextState.currentNodeId,
  });

  return NextResponse.json({ execution: updatedExecution, pendingApproval: nextApproval });
}
