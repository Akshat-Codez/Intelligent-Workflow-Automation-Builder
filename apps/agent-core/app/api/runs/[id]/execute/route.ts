import { NextResponse } from "next/server";
import { z } from "zod";
import { db, trace } from "@/lib/db";
import { Workflow } from "@/lib/engine/schema";
import { startExecution } from "@/lib/engine/executor";

const ExecuteBody = z.object({
  input: z.record(z.string(), z.unknown()).optional(),
  branchOverrides: z.record(z.string(), z.string()).optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rawBody = await req.json().catch(() => ({}));
  const parsedBody = ExecuteBody.safeParse(rawBody ?? {});
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Invalid execute payload", details: parsedBody.error.issues },
      { status: 400 }
    );
  }

  const { data: run } = await db.from("workflow_runs").select("*").eq("id", id).single();
  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });

  if (!["approved", "published"].includes(run.status)) {
    return NextResponse.json(
      { error: `Workflow must be approved or published before execution (current: "${run.status}")` },
      { status: 409 }
    );
  }

  const wfParsed = Workflow.safeParse(run.workflow);
  if (!wfParsed.success) {
    return NextResponse.json({ error: "Stored workflow is invalid" }, { status: 422 });
  }

  const input = parsedBody.data.input ?? {};
  const branchOverrides = parsedBody.data.branchOverrides ?? {};
  const state = startExecution(wfParsed.data, input, branchOverrides);

  const { data: execution, error: execErr } = await db
    .from("workflow_executions")
    .insert({
      run_id: id,
      status: state.status,
      current_node_id: state.currentNodeId,
      context: { input, branchOverrides },
      history: state.history,
      error: state.error ?? null,
    })
    .select("*")
    .single();

  if (execErr || !execution) {
    return NextResponse.json(
      { error: `Failed to save execution: ${execErr?.message ?? "unknown error"}` },
      { status: 500 }
    );
  }

  let approvalRecord = null;
  if (state.status === "waiting_approval" && state.pendingApproval) {
    const { data: approval } = await db
      .from("execution_approvals")
      .insert({
        execution_id: execution.id,
        node_id: state.pendingApproval.nodeId,
        role: state.pendingApproval.role,
        rule: state.pendingApproval.rule,
        summary: state.pendingApproval.summary,
      })
      .select("*")
      .single();
    approvalRecord = approval ?? null;
  }

  await trace(id, "executor", "start", {
    executionId: execution.id,
    status: state.status,
    currentNodeId: state.currentNodeId,
    stepsExecuted: state.history.length,
  });

  return NextResponse.json({ execution, pendingApproval: approvalRecord }, { status: 201 });
}
