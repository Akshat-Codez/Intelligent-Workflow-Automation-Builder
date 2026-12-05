import { db, trace, errMsg } from "../db";
import { planProcess, type Plan, type TokenUsage } from "./planner";
import { buildWorkflow } from "./builder";
import { validate } from "../engine/validator";
import { simulate } from "../engine/simulator";
import { retrievePolicyContext, type PolicyMatch } from "../rag/retrieve";
import type { BuilderOutput, Workflow } from "../engine/schema";

const MAX_ATTEMPTS = 3;    // retry cap: stops endless repair loops
const TIMEOUT_MS = 50_000; // time budget (Vercel Hobby limit is 60s; raise on Pro)

export type Outcome = {
  runId: string;
  status: string;
  workflow?: Workflow | null;
  openQuestions?: string[];
  assumptions?: string[];
  retrievedPolicies?: PolicyMatch[];
  usage?: TokenUsage & { durationMs: number; attempts: number };
  errors?: string[];
};

export async function runPipeline(
  text: string,
  options?: { category?: string; useRag?: boolean }
): Promise<Outcome> {
  const pipelineStartedAt = Date.now();
  const { data: run, error } = await db
    .from("workflow_runs")
    .insert({ input_text: text })
    .select()
    .single();
  if (error || !run) throw new Error(`Could not create run: ${error?.message}`);
  const runId: string = run.id;
  const deadline = Date.now() + TIMEOUT_MS;

  const totalUsage: TokenUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  const addUsage = (u: TokenUsage) => {
    totalUsage.inputTokens += u.inputTokens;
    totalUsage.outputTokens += u.outputTokens;
    totalUsage.totalTokens += u.totalTokens;
  };

  // Every exit path goes through here: one place writes the final status
  const finish = async (
    status: string,
    dbFields: Record<string, unknown>,
    outcome: Partial<Outcome> = {},
    attempts = 0
  ): Promise<Outcome> => {
    const usageSummary = {
      ...totalUsage,
      durationMs: Date.now() - pipelineStartedAt,
      attempts,
    };
    const { error: updateErr } = await db
      .from("workflow_runs")
      .update({ status, ...dbFields })
      .eq("id", runId);
    if (updateErr) {
      console.error("Failed to update workflow_runs status:", updateErr.message);
    }
    await trace(runId, "orchestrator", "status", { status, usage: usageSummary, ...outcome });
    return { runId, status, usage: usageSummary, ...outcome };
  };

  // 0. Retrieve relevant company policies via RAG (non-fatal if empty or unconfigured)
  let policyContext = "";
  let retrievedPolicies: PolicyMatch[] = [];
  if (options?.useRag !== false) {
    const rag = await retrievePolicyContext(text, { category: options?.category ?? null });
    policyContext = rag.formattedContext;
    retrievedPolicies = rag.matches;
    await trace(runId, "rag", "retrieve", {
      matchCount: rag.matches.length,
      warning: rag.warning ?? null,
      matches: rag.matches.map((m) => ({
        documentTitle: m.documentTitle,
        category: m.category,
        similarity: Number(m.similarity.toFixed(3)),
        excerpt: m.content.slice(0, 180),
      })),
    });
  }

  // 1. Plan
  let plan: Plan;
  try {
    const planRes = await planProcess(text, policyContext);
    plan = planRes.plan;
    addUsage(planRes.usage);
    await trace(runId, "planner", "plan", {
      ...plan,
      usage: planRes.usage,
      durationMs: planRes.durationMs,
    });
  } catch (e) {
    await trace(runId, "planner", "error", { error: errMsg(e) });
    return finish(
      "failed_needs_human",
      { open_questions: [`Planner failed: ${errMsg(e)}`] },
      { retrievedPolicies, errors: [errMsg(e)] }
    );
  }

  // 2. Build, check, repair
  let feedback: string[] = [];
  let lastWorkflow: Workflow | undefined;
  let attemptsRun = 0;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (Date.now() > deadline) {
      feedback = [...feedback, "Time budget exceeded before a valid workflow was produced"];
      break;
    }
    attemptsRun = attempt;

    let built: BuilderOutput;
    try {
      const buildRes = await buildWorkflow({
        text,
        plan,
        feedback,
        previous: lastWorkflow,
        policyContext,
      });
      built = buildRes.output;
      addUsage(buildRes.usage);
      await trace(
        runId,
        "builder",
        "build",
        { ...built, usage: buildRes.usage, durationMs: buildRes.durationMs },
        attempt
      );
    } catch (e) {
      // Model returned output that didn't match the schema, or the API failed
      feedback = [`Builder produced invalid output: ${errMsg(e)}`];
      await trace(runId, "builder", "error", { error: errMsg(e) }, attempt);
      await trace(runId, "orchestrator", "repair", { attempt, errors: feedback }, attempt);
      continue;
    }

    lastWorkflow = built.workflow;

    const structural = validate(built.workflow);
    await trace(runId, "validator", "validate", { errors: structural }, attempt);

    const sim = simulate(built.workflow);
    await trace(runId, "simulator", "simulate", sim, attempt);

    const errors = [...structural, ...sim.issues];

    if (errors.length === 0) {
      // Always human review, even when there are open questions
      return finish(
        "needs_review",
        {
          workflow: built.workflow,
          open_questions: built.openQuestions,
          assumptions: built.assumptions,
        },
        {
          workflow: built.workflow,
          openQuestions: built.openQuestions,
          assumptions: built.assumptions,
          retrievedPolicies,
        },
        attempt
      );
    }

    feedback = errors;
    await trace(runId, "orchestrator", "repair", { attempt, errors }, attempt);
  }

  // 3. Out of attempts or time: never auto-publish, escalate to a human
  return finish(
    "failed_needs_human",
    { open_questions: feedback, workflow: lastWorkflow ?? null },
    { errors: feedback, workflow: lastWorkflow ?? null, retrievedPolicies },
    attemptsRun
  );
}
