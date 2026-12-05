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

export async function runCompileAgentLoop(params: {
  prompt: string;
  answers?: Record<string, string>;
}): Promise<AgentCompileResponse> {
  const trace: AgentTraceItem[] = [];

  // 1. Planner: ask about missing rules instead of guessing
  const ruleCheck = await checkMissingRules(params.prompt, params.answers);
  trace.push({
    agent: "planner",
    action: "check_rules",
    result: {
      mode: ruleCheck.mode,
      complete: ruleCheck.complete,
      questions: ruleCheck.questions,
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

  // 2 & 3. Builder + Tester bounded fix loop (max 3 attempts)
  let previousErrors: string[] = [];
  let previousDraft: unknown;
  let lastUnreached: string[] = [];
  let mode: "openai" | "fallback" = ruleCheck.mode;

  for (let attempt = 1; attempt <= MAX_COMPILE_ATTEMPTS; attempt++) {
    const built = await generateWorkflowCandidate({
      prompt: params.prompt,
      answers: params.answers,
      previousErrors,
      previousDraft,
    });
    mode = built.mode;
    previousDraft = built.raw;

    trace.push({
      agent: "builder",
      action: attempt === 1 ? "generate_workflow" : "fix_workflow",
      attempt,
      result: { mode: built.mode },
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
