import type { Workflow } from "./schema";
import {
  simulateWorkflow,
  type Decision,
  type SimulationPathEntry,
  type SubmissionStatus,
} from "./submissions";

export const MAX_TEST_CASES = 64;

export interface WorkflowTestCase {
  inputs: Record<string, unknown>;
  decisions: Record<string, Decision>;
  path: SimulationPathEntry[];
  status: SubmissionStatus;
}

export interface TestWorkflowResult {
  cases: WorkflowTestCase[];
  capped: boolean;
  unreachedSteps: string[];
}

function generateCombinations<T>(
  entries: Array<[string, T[]]>,
  limit: number
): { items: Array<Record<string, T>>; capped: boolean } {
  const items: Array<Record<string, T>> = [];
  let capped = false;

  function backtrack(index: number, current: Record<string, T>): void {
    if (capped) {
      return;
    }
    if (index === entries.length) {
      if (items.length >= limit) {
        capped = true;
        return;
      }
      items.push({ ...current });
      return;
    }

    const [key, values] = entries[index];
    for (const value of values) {
      if (capped) {
        return;
      }
      current[key] = value;
      backtrack(index + 1, current);
    }
  }

  backtrack(0, {});
  return { items, capped };
}

function buildFieldCandidates(definition: Workflow): Array<[string, unknown[]]> {
  const candidates = new Map<string, Set<unknown>>();

  for (const step of definition.steps) {
    if (step.type !== "condition") {
      continue;
    }

    let values = candidates.get(step.if.field);
    if (!values) {
      values = new Set<unknown>();
      candidates.set(step.if.field, values);
    }

    if (
      (step.if.op === ">" || step.if.op === "<") &&
      typeof step.if.value === "number"
    ) {
      values.add(step.if.value - 1);
      values.add(step.if.value);
      values.add(step.if.value + 1);
    } else if (step.if.op === "==" && typeof step.if.value === "number") {
      values.add(step.if.value);
      values.add(step.if.value + 1);
    } else if (step.if.op === "==" && typeof step.if.value === "string") {
      values.add(step.if.value);
      values.add(`${step.if.value}_other`);
    }
  }

  for (const field of definition.fields) {
    if (!field.required) {
      continue;
    }
    const existing = candidates.get(field.id);
    if (!existing || existing.size === 0) {
      candidates.set(
        field.id,
        new Set<unknown>([field.type === "number" ? 0 : "sample"])
      );
    }
  }

  return Array.from(candidates.entries(), ([fieldId, set]) => [
    fieldId,
    Array.from(set),
  ]);
}

export function testWorkflow(
  definition: Workflow,
  options?: { maxCases?: number }
): TestWorkflowResult {
  const maxCases = Math.max(1, options?.maxCases ?? MAX_TEST_CASES);

  const fieldEntries = buildFieldCandidates(definition);
  const approvalEntries: Array<[string, Decision[]]> = definition.steps
    .filter((step) => step.type === "approval")
    .map((step) => [step.id, ["approve", "reject"]]);

  const dataCombo = generateCombinations(fieldEntries, maxCases);
  const decisionCombo = generateCombinations(approvalEntries, maxCases);

  const cases: WorkflowTestCase[] = [];
  const reachedSteps = new Set<string>();
  let capped = dataCombo.capped || decisionCombo.capped;

  for (const inputs of dataCombo.items) {
    if (cases.length >= maxCases) {
      capped = true;
      break;
    }
    for (const decisions of decisionCombo.items) {
      if (cases.length >= maxCases) {
        capped = true;
        break;
      }

      const result = simulateWorkflow(definition, inputs, decisions);
      for (const entry of result.path) {
        reachedSteps.add(entry.stepId);
      }

      cases.push({
        inputs,
        decisions,
        path: result.path,
        status: result.status,
      });
    }
  }

  const unreachedSteps = definition.steps
    .map((step) => step.id)
    .filter((id) => !reachedSteps.has(id));

  return {
    cases,
    capped,
    unreachedSteps,
  };
}
