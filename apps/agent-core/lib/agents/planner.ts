import { generateObject } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";

export const Plan = z.object({
  steps: z.array(
    z.object({
      order: z.number(),
      action: z.string(),
      actor: z.string().nullable(),
    })
  ),
  missingInfo: z.array(z.string()),
});
export type Plan = z.infer<typeof Plan>;

export type TokenUsage = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
};

export type PlanResult = {
  plan: Plan;
  usage: TokenUsage;
  durationMs: number;
};

export async function planProcess(text: string, policyContext = ""): Promise<PlanResult> {
  const startedAt = Date.now();
  const policySection = policyContext
    ? `\n\nCOMPANY POLICY CONTEXT (use these verified rules/thresholds/approvers if relevant, and do not invent anything beyond them):\n${policyContext}`
    : "";

  const { object, usage } = await generateObject({
    model: openai("gpt-4o-mini"),
    schema: Plan,
    temperature: 0.1,
    system:
      "You turn a process description into ordered steps. " +
      "If verified company policy context is provided, apply those exact thresholds, approvers, SLAs, and rules. " +
      "List anything still unclear or missing: who approves, thresholds, what happens on failure, deadlines. " +
      "Never invent rules. If something is missing from both the process text and the policy context, put it in missingInfo.",
    prompt: `PROCESS DESCRIPTION:\n${text}${policySection}`,
  });

  return {
    plan: object,
    usage: {
      inputTokens: usage?.inputTokens ?? 0,
      outputTokens: usage?.outputTokens ?? 0,
      totalTokens: usage?.totalTokens ?? 0,
    },
    durationMs: Date.now() - startedAt,
  };
}
