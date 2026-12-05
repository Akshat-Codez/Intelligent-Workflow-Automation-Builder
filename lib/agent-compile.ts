import "server-only";
import {
  checkMissingRules,
  generateWorkflowCandidate,
} from "./ai";
import { workflowToReactFlow, type ReactFlowGraph } from "./graph";
import { WorkflowSchema, type Workflow } from "./schema";
import { testWorkflow } from "./test-workflow";
import { validateWorkflow } from "./validate";

export const MAX_COMPILE_ATTEMPTS = 3;

export interface AgentTraceItem {
  agent: "planner" | "builder" | "tester";
  action: string;
  attempt?: number;
  result: Record<string, unknown>;
}

export type AgentCompileResponse =
  | {
      status: "needs_clarification";
      mode: "openai" | "fallback";
      questions: string[];
      trace: AgentTraceItem[];
    }
  | {
      status: "compiled";
      mode: "openai" | "fallback";
      attempts: number;
      definition: Workflow;
      graph: ReactFlowGraph;
      testSummary: {
        totalCases: number;
        capped: boolean;
        unreachedSteps: string[];
      };
      trace: AgentTraceItem[];
    }
  | {
      status: "failed";
      mode: "openai" | "fallback";
      attempts: number;
      errors: string[];
      unreachedSteps: string[];
      trace: AgentTraceItem[];
    };

function isTransientAiError(err: unknown): boolean {
  if (!(err instanceof Error)) {
    return false;
  }
  return (
    err.message.includes("status 503") ||
    err.message.includes("status 429") ||
    err.message.includes("timed out")
  );
}

async function withFallbackOnTransient<T>(
  runPrimary: () => Promise<T>,
  runFallback: () => Promise<T>
): Promise<{ value: T; fallbackReason?: string }> {
  try {
    return { value: await runPrimary() };
  } catch (err) {
    if (!isTransientAiError(err)) {
      throw err;
    }
    const savedKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    try {
      return {
        value: await runFallback(),
        fallbackReason: err instanceof Error ? err.message : "AI unavailable",
      };
    } finally {
      if (savedKey !== undefined) {
        process.env.OPENAI_API_KEY = savedKey;
      }
    }
  }
}

export async function runCompileAgentLoop(params: {
  prompt: string;
  answers?: Record<string, string>;
}): Promise<AgentCompileResponse> {
  const trace: AgentTraceItem[] = [];

  const hasAnswers = Boolean(
    params.answers && Object.keys(params.answers).length > 0
  );

  let mode: "openai" | "fallback" = "openai";

  // 1. Planner: ask about missing rules instead of guessing (skip if user already answered)
  if (hasAnswers) {
    trace.push({
      agent: "planner",
      action: "apply_answers",
      result: { answerCount: Object.keys(params.answers ?? {}).length },
    });
  } else {
    const checked = await withFallbackOnTransient(
      () => checkMissingRules(params.prompt, params.answers),
      () => checkMissingRules(params.prompt, params.answers)
    );
    const ruleCheck = checked.value;
    mode = ruleCheck.mode;
    trace.push({
      agent: "planner",
      action: "check_rules",
      result: {
        mode: ruleCheck.mode,
        complete: ruleCheck.complete,
        questions: ruleCheck.questions,
        ...(checked.fallbackReason
          ? { fallbackReason: checked.fallbackReason }
          : {}),
      },
    });

    if (!ruleCheck.complete && ruleCheck.questions.length > 0) {
      return {
        status: "needs_clarification",
        mode: ruleCheck.mode,
        questions: ruleCheck.questions,
        trace,
      };
    }
  }

  // 2 & 3. Builder + Tester bounded fix loop (max 3 attempts)
  let previousErrors: string[] = [];
  let previousDraft: unknown;
  let lastUnreached: string[] = [];

  for (let attempt = 1; attempt <= MAX_COMPILE_ATTEMPTS; attempt++) {
    let built: { raw: unknown; mode: "openai" | "fallback" };
    let fallbackReason: string | undefined;
    try {
      const generated = await withFallbackOnTransient(
        () =>
          generateWorkflowCandidate({
            prompt: params.prompt,
            answers: params.answers,
            previousErrors,
            previousDraft,
          }),
        () =>
          generateWorkflowCandidate({
            prompt: params.prompt,
            answers: params.answers,
            previousErrors,
            previousDraft,
          })
      );
      built = generated.value;
      fallbackReason = generated.fallbackReason;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid JSON output";
      if (
        err instanceof SyntaxError ||
        msg.includes("did not contain valid JSON")
      ) {
        previousErrors = [msg];
        lastUnreached = [];
        trace.push({
          agent: "builder",
          action: attempt === 1 ? "generate_workflow" : "fix_workflow",
          attempt,
          result: { error: msg },
        });
        continue;
      }
      throw err;
    }
    mode = built.mode;
    previousDraft = built.raw;

    trace.push({
      agent: "builder",
      action: attempt === 1 ? "generate_workflow" : "fix_workflow",
      attempt,
      result: {
        mode: built.mode,
        ...(fallbackReason ? { fallbackReason } : {}),
      },
    });

    const parsed = WorkflowSchema.safeParse(built.raw);
    if (!parsed.success) {
      previousErrors = parsed.error.issues.map(
        (issue) => `${issue.path.join(".") || "root"}: ${issue.message}`
      );
      lastUnreached = [];
      trace.push({
        agent: "tester",
        action: "validate_and_test",
        attempt,
        result: {
          valid: false,
          errors: previousErrors,
        },
      });
      continue;
    }

    const validation = validateWorkflow(parsed.data);
    if (!validation.valid) {
      previousErrors = validation.errors.map((e) => e.message);
      lastUnreached = [];
      trace.push({
        agent: "tester",
        action: "validate_and_test",
        attempt,
        result: {
          valid: false,
          errors: previousErrors,
        },
      });
      continue;
    }

    const testResult = testWorkflow(parsed.data);
    lastUnreached = testResult.unreachedSteps;
    if (testResult.unreachedSteps.length > 0) {
      previousErrors = [
        `Unreached steps found during simulation: ${testResult.unreachedSteps.join(", ")}`,
      ];
      trace.push({
        agent: "tester",
        action: "validate_and_test",
        attempt,
        result: {
          valid: false,
          totalCases: testResult.cases.length,
          unreachedSteps: testResult.unreachedSteps,
        },
      });
      continue;
    }

    trace.push({
      agent: "tester",
      action: "validate_and_test",
      attempt,
      result: {
        valid: true,
        totalCases: testResult.cases.length,
        capped: testResult.capped,
        unreachedSteps: [],
      },
    });

    return {
      status: "compiled",
      mode,
      attempts: attempt,
      definition: parsed.data,
      graph: workflowToReactFlow(parsed.data),
      testSummary: {
        totalCases: testResult.cases.length,
        capped: testResult.capped,
        unreachedSteps: [],
      },
      trace,
    };
  }

  return {
    status: "failed",
    mode,
    attempts: MAX_COMPILE_ATTEMPTS,
    errors: previousErrors,
    unreachedSteps: lastUnreached,
    trace,
  };
}
