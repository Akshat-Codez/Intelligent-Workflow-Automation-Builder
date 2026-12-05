import { NextResponse } from "next/server";
import { db, trace } from "@/lib/db";
import { Workflow } from "@/lib/engine/schema";
import { validate } from "@/lib/engine/validator";
import { diffWorkflow } from "@/lib/engine/diff";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => null);

  if (!body || !["approve", "reject"].includes(body.decision)) {
    return NextResponse.json({ error: 'decision must be "approve" or "reject"' }, { status: 400 });
  }

  const { data: run } = await db.from("workflow_runs").select("*").eq("id", id).single();
  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });

  if (!["needs_review", "failed_needs_human"].includes(run.status)) {
    return NextResponse.json(
      { error: `Run is "${run.status}", not awaiting a decision` },
      { status: 409 }
    );
  }

  if (body.decision === "reject") {
    await db.from("workflow_runs").update({ status: "rejected" }).eq("id", id);
    await trace(id, "human", "decision", { decision: "reject", reason: body.reason ?? null });
    return NextResponse.json({ status: "rejected" });
  }

  // Approve: use the human's edits if given, otherwise the AI's workflow
  let candidate: unknown = run.workflow;
  let edited = false;
  if (body.edits) {
    candidate = body.edits;
    edited = true;
  }

  const parsed = Workflow.safeParse(candidate);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid workflow", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const errors = validate(parsed.data);
  if (errors.length > 0) {
    return NextResponse.json({ error: "Workflow has structural errors", errors }, { status: 422 });
  }

  const previousParsed = Workflow.safeParse(run.workflow);
  const diff = edited
    ? diffWorkflow(previousParsed.success ? previousParsed.data : null, parsed.data)
    : null;

  await db.from("workflow_runs").update({ status: "approved", workflow: parsed.data }).eq("id", id);
  await trace(id, "human", "decision", { decision: "approve", edited, diff });
  return NextResponse.json({ status: "approved", diff });
}
