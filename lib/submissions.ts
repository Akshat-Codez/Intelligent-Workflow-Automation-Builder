import type { SupabaseClient } from "@supabase/supabase-js";
import { validateLeaveDateRange } from "./date-limits";
import { runWorkflow, type SubmissionData } from "./engine";
import type {
  ApprovalStep,
  MessageStep,
  Workflow,
  WorkflowField,
  WorkflowStep,
} from "./schema";

export type SubmissionStatus = "pending" | "approved" | "rejected";
export type Decision = "approve" | "reject";

export interface SubmissionDataValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateSubmissionData(
  fields: WorkflowField[],
  data: unknown
): SubmissionDataValidationResult {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return { valid: false, errors: ["Submission data must be an object"] };
  }

  const record = data as Record<string, unknown>;
  const fieldMap = new Map<string, WorkflowField>();
  for (const field of fields) {
    fieldMap.set(field.id, field);
  }

  const errors: string[] = [];

  for (const key of Object.keys(record)) {
    if (!fieldMap.has(key)) {
      errors.push(`Unknown field "${key}"`);
    }
  }

  for (const field of fields) {
    const value = record[field.id];

    if (value === undefined || value === null) {
      if (field.required) {
        errors.push(`Field "${field.id}" is required`);
      }
      continue;
    }

    if (field.type === "text") {
      if (typeof value !== "string") {
        errors.push(`Field "${field.id}" must be a string`);
      } else if (field.required && value.trim().length === 0) {
        errors.push(`Field "${field.id}" is required`);
      }
    } else if (field.type === "number") {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        errors.push(`Field "${field.id}" must be a finite number`);
      }
    }
  }

  const startValue =
    typeof record.start === "string"
      ? record.start
      : typeof record.start_date === "string"
        ? record.start_date
        : undefined;
  const endValue =
    typeof record.end === "string"
      ? record.end
      : typeof record.end_date === "string"
        ? record.end_date
        : undefined;

  if (startValue !== undefined || endValue !== undefined) {
    const leaveType =
      typeof record.type === "string"
        ? record.type
        : typeof record.leaveType === "string"
          ? record.leaveType
          : typeof record.leave_type === "string"
            ? record.leave_type
            : undefined;

    if (startValue !== undefined && endValue !== undefined) {
      errors.push(
        ...validateLeaveDateRange({
          start: startValue,
          end: endValue,
          leaveType,
        })
      );
    } else {
      const single = startValue ?? endValue ?? "";
      errors.push(
        ...validateLeaveDateRange({
          start: single,
          end: single,
          leaveType,
        })
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

export function resolveStepOutcome(
  step: ApprovalStep | MessageStep,
  hasRejection: boolean
): { status: SubmissionStatus; currentStep: string | null } {
  if (step.type === "approval") {
    return { status: "pending", currentStep: step.id };
  }
  return {
    status: hasRejection ? "rejected" : "approved",
    currentStep: null,
  };
}

export async function writeAuditLogs(
  supabase: SupabaseClient,
  submissionId: string,
  events: string[]
): Promise<void> {
  if (events.length === 0) {
    return;
  }

  try {
    const rows = events.map((event) => ({
      submission_id: submissionId,
      event,
    }));
    const { error } = await supabase.from("audit_logs").insert(rows);
    if (error) {
      console.error("Failed to write audit logs:", error.message);
    }
  } catch (err) {
    console.error("Failed to write audit logs:", err);
  }
}

export interface SimulationPathEntry {
  stepId: string;
  type: WorkflowStep["type"];
  branch?: "then" | "else";
  decision?: Decision;
}

export interface SimulationResult {
  status: SubmissionStatus;
  currentStep: string | null;
  hasRejection: boolean;
  path: SimulationPathEntry[];
}

export function simulateWorkflow(
  definition: Workflow,
  data: SubmissionData,
  decisions: Record<string, Decision>
): SimulationResult {
  let currentId: string | undefined = definition.steps[0]?.id;
  let hasRejection = false;
  const path: SimulationPathEntry[] = [];
  const seenApprovals = new Set<string>();

  while (true) {
    const result = runWorkflow(definition, data, currentId);

    for (const entry of result.trace) {
      if (entry.type === "condition") {
        path.push(entry);
      }
    }

    if (result.step.type === "message") {
      path.push({ stepId: result.step.id, type: "message" });
      const outcome = resolveStepOutcome(result.step, hasRejection);
      return {
        status: outcome.status,
        currentStep: outcome.currentStep,
        hasRejection,
        path,
      };
    }

    const decision = decisions[result.step.id];
    if (!decision) {
      path.push({ stepId: result.step.id, type: "approval" });
      return {
        status: "pending",
        currentStep: result.step.id,
        hasRejection,
        path,
      };
    }

    if (seenApprovals.has(result.step.id)) {
      throw new Error(`Loop detected at approval step "${result.step.id}"`);
    }
    seenApprovals.add(result.step.id);

    if (decision === "reject") {
      hasRejection = true;
    }

    path.push({
      stepId: result.step.id,
      type: "approval",
      decision,
    });

    currentId =
      decision === "approve" ? result.step.onApprove : result.step.onReject;
  }
}
