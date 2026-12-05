import type { Workflow, WorkflowField, WorkflowStep } from "./schema";

export type ValidationErrorCode =
  | "DUPLICATE_FIELD_ID"
  | "DUPLICATE_STEP_ID"
  | "MISSING_STEP_TARGET"
  | "LOOP_DETECTED"
  | "UNREACHABLE_STEP"
  | "UNKNOWN_FIELD"
  | "CONDITION_FIELD_NOT_REQUIRED"
  | "INVALID_CONDITION_OPERATOR_TYPE";

export interface ValidationIssue {
  code: ValidationErrorCode;
  message: string;
  stepId?: string;
  fieldId?: string;
  targetId?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
}

function getStepTargets(step: WorkflowStep): string[] {
  switch (step.type) {
    case "condition":
      return [step.then, step.else];
    case "approval":
      return [step.onApprove, step.onReject];
    case "message":
      return [];
  }
}

export function validateWorkflow(workflow: Workflow): ValidationResult {
  const errors: ValidationIssue[] = [];

  const fieldMap = new Map<string, WorkflowField>();
  for (const field of workflow.fields) {
    if (fieldMap.has(field.id)) {
      errors.push({
        code: "DUPLICATE_FIELD_ID",
        message: `Duplicate field id "${field.id}"`,
        fieldId: field.id,
      });
    } else {
      fieldMap.set(field.id, field);
    }
  }

  const stepMap = new Map<string, WorkflowStep>();
  for (const step of workflow.steps) {
    if (stepMap.has(step.id)) {
      errors.push({
        code: "DUPLICATE_STEP_ID",
        message: `Duplicate step id "${step.id}"`,
        stepId: step.id,
      });
    } else {
      stepMap.set(step.id, step);
    }
  }

  for (const step of workflow.steps) {
    if (step.type === "condition") {
      const field = fieldMap.get(step.if.field);
      if (!field) {
        errors.push({
          code: "UNKNOWN_FIELD",
          message: `Condition step "${step.id}" references unknown field "${step.if.field}"`,
          stepId: step.id,
          fieldId: step.if.field,
        });
      } else {
        if (!field.required) {
          errors.push({
            code: "CONDITION_FIELD_NOT_REQUIRED",
            message: `Condition step "${step.id}" references optional field "${field.id}"; condition fields must be required`,
            stepId: step.id,
            fieldId: field.id,
          });
        }
        if (
          (step.if.op === ">" || step.if.op === "<") &&
          (field.type !== "number" ||
            typeof step.if.value !== "number" ||
            Number.isNaN(step.if.value))
        ) {
          errors.push({
            code: "INVALID_CONDITION_OPERATOR_TYPE",
            message: `Condition step "${step.id}" uses "${step.if.op}", which requires a number field and a number value`,
            stepId: step.id,
            fieldId: field.id,
          });
        }
      }
    }

    for (const targetId of getStepTargets(step)) {
      if (!stepMap.has(targetId)) {
        errors.push({
          code: "MISSING_STEP_TARGET",
          message: `Step "${step.id}" references missing target step "${targetId}"`,
          stepId: step.id,
          targetId,
        });
      }
    }
  }

  if (workflow.steps.length > 0) {
    const visited = new Set<string>();
    const onStack = new Set<string>();
    const reachable = new Set<string>();

    const visit = (stepId: string, markReachable: boolean): void => {
      onStack.add(stepId);
      visited.add(stepId);
      if (markReachable) {
        reachable.add(stepId);
      }

      const step = stepMap.get(stepId);
      if (step) {
        for (const targetId of getStepTargets(step)) {
          if (!stepMap.has(targetId)) {
            continue;
          }
          if (onStack.has(targetId)) {
            errors.push({
              code: "LOOP_DETECTED",
              message: `Loop detected from step "${stepId}" to "${targetId}"`,
              stepId,
              targetId,
            });
          } else if (!visited.has(targetId)) {
            visit(targetId, markReachable);
          }
        }
      }

      onStack.delete(stepId);
    };

    visit(workflow.steps[0].id, true);

    for (const step of workflow.steps) {
      if (!reachable.has(step.id)) {
        errors.push({
          code: "UNREACHABLE_STEP",
          message: `Step "${step.id}" is unreachable from start step "${workflow.steps[0].id}"`,
          stepId: step.id,
        });
      }
    }

    for (const step of workflow.steps) {
      if (!visited.has(step.id)) {
        visit(step.id, false);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
