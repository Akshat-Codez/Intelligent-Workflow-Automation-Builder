import { generateObject } from "ai";
import { BuilderOutput, type Workflow } from "../engine/schema";
import { getBuilderModel } from "../ai";
import type { Plan, TokenUsage } from "./planner";

const SYSTEM = `You convert a process into a workflow graph.

Rules:
- Exactly one start node and at least one end node.
- Node types: start, task, decision, approval, end. No other types.
- Every decision has 2 or more outgoing edges, each with a short condition.
- Every task and approval has a role (who does it).
- Ids are lowercase letters, numbers, and underscores only.
- If verified company policy context is provided, apply its exact rules, thresholds, and approvers, and cite them in assumptions (e.g. "Applied policy: <Title> - <rule>").
- Never invent a rule, threshold, or role not present in the process text or policy context. If one is missing, leave role/rule null, add a question to openQuestions, and record any guess in assumptions.
- Use null for any field that does not apply.`;

export type BuildResult = {
  output: BuilderOutput;
  usage: TokenUsage;
  durationMs: number;
};

export async function buildWorkflow(input: {
  text: string;
  plan: Plan;
  feedback: string[];
  previous?: Workflow;
  policyContext?: string;
}): Promise<BuildResult> {
  const startedAt = Date.now();
  const policySection = input.policyContext
    ? `\n\nCOMPANY POLICY CONTEXT:\n${input.policyContext}`
    : "";

  const repair = input.feedback.length
    ? `\n\nYOUR LAST ATTEMPT (keep what is correct, fix what is broken):\n${JSON.stringify(input.previous ?? {}, null, 2)}\n\nERRORS TO FIX:\n- ${input.feedback.join("\n- ")}`
    : "";

  const { object, usage } = await generateObject({
    model: getBuilderModel(),
    schema: BuilderOutput,
    temperature: 0.1,
    system: SYSTEM,
    prompt: `PROCESS:\n${input.text}\n\nPLAN:\n${JSON.stringify(input.plan, null, 2)}${policySection}${repair}`,
  });

  return {
    output: object,
    usage: {
      inputTokens: usage?.inputTokens ?? 0,
      outputTokens: usage?.outputTokens ?? 0,
      totalTokens: usage?.totalTokens ?? 0,
    },
    durationMs: Date.now() - startedAt,
  };
}
