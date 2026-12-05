import type {
  ApprovalStep,
  ConditionStep,
  MessageStep,
  Workflow,
  WorkflowStep,
} from "./schema";

export type SubmissionData = Record<string, unknown>;

export interface EngineTraceEntry {
  stepId: string;
  type: WorkflowStep["type"];
  branch?: "then" | "else";
}

export interface EngineResult {
  step: ApprovalStep | MessageStep;
  visitedStepIds: string[];
  trace: EngineTraceEntry[];
}

export function evaluateCondition(
  condition: ConditionStep["if"],
  data: SubmissionData
): boolean {
  const actual = data[condition.field];

  switch (condition.op) {
    case ">":
      return (
        typeof actual === "number" &&
        !Number.isNaN(actual) &&
        typeof condition.value === "number" &&
        actual > condition.value
      );
    case "<":
      return (
        typeof actual === "number" &&
        !Number.isNaN(actual) &&
        typeof condition.value === "number" &&
        actual < condition.value
      );
    case "==":
      return actual === condition.value;
  }
}

export function runWorkflow(
  workflow: Workflow,
  data: SubmissionData,
  startStepId?: string
): EngineResult {
  const stepMap = new Map<string, WorkflowStep>();
  for (const step of workflow.steps) {
    if (!stepMap.has(step.id)) {
      stepMap.set(step.id, step);
    }
  }

  let currentId = startStepId ?? workflow.steps[0]?.id;
  if (!currentId) {
    throw new Error("Workflow has no steps");
  }

  const visitedConditions = new Set<string>();
  const trace: EngineTraceEntry[] = [];

  while (true) {
    const step = stepMap.get(currentId);
    if (!step) {
      throw new Error(`Step "${currentId}" not found`);
    }

    if (step.type === "approval" || step.type === "message") {
      trace.push({ stepId: step.id, type: step.type });
      return {
        step,
        visitedStepIds: trace.map((entry) => entry.stepId),
        trace,
      };
    }

    if (visitedConditions.has(step.id)) {
      throw new Error(`Loop detected at step "${step.id}"`);
    }
    visitedConditions.add(step.id);

    const matched = evaluateCondition(step.if, data);
    const branch = matched ? "then" : "else";
    trace.push({ stepId: step.id, type: step.type, branch });
    currentId = matched ? step.then : step.else;
  }
}
