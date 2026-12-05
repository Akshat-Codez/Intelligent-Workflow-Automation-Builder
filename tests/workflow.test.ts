import { describe, expect, it } from "vitest";
import { runWorkflow } from "../lib/engine";
import { WorkflowSchema, type Workflow } from "../lib/schema";
import { validateWorkflow } from "../lib/validate";

function createExpenseWorkflow(): Workflow {
  return {
    title: "Expense Approval",
    fields: [
      { id: "amount", label: "Amount", type: "number", required: true },
      { id: "department", label: "Department", type: "text", required: true },
    ],
    steps: [
      {
        type: "condition",
        id: "check-high-amount",
        if: { field: "amount", op: ">", value: 1000 },
        then: "director-approval",
        else: "check-low-amount",
      },
      {
        type: "condition",
        id: "check-low-amount",
        if: { field: "amount", op: "<", value: 100 },
        then: "auto-approved-msg",
        else: "manager-approval",
      },
      {
        type: "approval",
        id: "director-approval",
        role: "director",
        onApprove: "approved-msg",
        onReject: "rejected-msg",
      },
      {
        type: "approval",
        id: "manager-approval",
        role: "manager",
        onApprove: "approved-msg",
        onReject: "rejected-msg",
      },
      {
        type: "message",
        id: "auto-approved-msg",
        intent: "notify_auto_approved",
      },
      {
        type: "message",
        id: "approved-msg",
        intent: "notify_approved",
      },
      {
        type: "message",
        id: "rejected-msg",
        intent: "notify_rejected",
      },
    ],
  };
}

describe("WorkflowSchema", () => {
  it("accepts a valid workflow", () => {
    const parsed = WorkflowSchema.safeParse(createExpenseWorkflow());
    expect(parsed.success).toBe(true);
  });

  it("rejects a workflow with no steps", () => {
    const parsed = WorkflowSchema.safeParse({
      title: "Empty",
      fields: [],
      steps: [],
    });
    expect(parsed.success).toBe(false);
  });
});

describe("validateWorkflow", () => {
  it("passes a valid workflow", () => {
    const result = validateWorkflow(createExpenseWorkflow());
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("reports duplicate field and step ids", () => {
    const wf: Workflow = {
      title: "Duplicates",
      fields: [
        { id: "amount", label: "Amount", type: "number", required: true },
        { id: "amount", label: "Amount 2", type: "number", required: false },
      ],
      steps: [
        { type: "message", id: "done", intent: "finish" },
        { type: "message", id: "done", intent: "finish_again" },
      ],
    };

    const result = validateWorkflow(wf);
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.code)).toContain("DUPLICATE_FIELD_ID");
    expect(result.errors.map((e) => e.code)).toContain("DUPLICATE_STEP_ID");
  });

  it("reports missing step targets", () => {
    const wf: Workflow = {
      title: "Missing Target",
      fields: [{ id: "amount", label: "Amount", type: "number", required: true }],
      steps: [
        {
          type: "condition",
          id: "start",
          if: { field: "amount", op: ">", value: 10 },
          then: "non-existent-then",
          else: "approve",
        },
        {
          type: "approval",
          id: "approve",
          role: "manager",
          onApprove: "non-existent-approve",
          onReject: "end",
        },
        { type: "message", id: "end", intent: "done" },
      ],
    };

    const result = validateWorkflow(wf);
    expect(result.valid).toBe(false);
    const missing = result.errors.filter((e) => e.code === "MISSING_STEP_TARGET");
    expect(missing).toHaveLength(2);
    expect(missing.map((e) => e.targetId)).toEqual([
      "non-existent-then",
      "non-existent-approve",
    ]);
  });

  it("reports loops (cycles)", () => {
    const wf: Workflow = {
      title: "Looping Workflow",
      fields: [{ id: "amount", label: "Amount", type: "number", required: true }],
      steps: [
        {
          type: "condition",
          id: "step-a",
          if: { field: "amount", op: ">", value: 10 },
          then: "step-b",
          else: "end",
        },
        {
          type: "condition",
          id: "step-b",
          if: { field: "amount", op: "<", value: 50 },
          then: "step-a",
          else: "end",
        },
        { type: "message", id: "end", intent: "done" },
      ],
    };

    const result = validateWorkflow(wf);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === "LOOP_DETECTED")).toBe(true);
  });

  it("reports unreachable steps", () => {
    const wf: Workflow = {
      title: "Unreachable",
      fields: [],
      steps: [
        { type: "message", id: "start", intent: "done" },
        { type: "message", id: "orphan", intent: "never_reached" },
      ],
    };

    const result = validateWorkflow(wf);
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([
      expect.objectContaining({
        code: "UNREACHABLE_STEP",
        stepId: "orphan",
      }),
    ]);
  });

  it("reports unknown fields in conditions", () => {
    const wf: Workflow = {
      title: "Unknown Field",
      fields: [{ id: "amount", label: "Amount", type: "number", required: true }],
      steps: [
        {
          type: "condition",
          id: "start",
          if: { field: "nonexistent_field", op: "==", value: "yes" },
          then: "end",
          else: "end",
        },
        { type: "message", id: "end", intent: "done" },
      ],
    };

    const result = validateWorkflow(wf);
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([
      expect.objectContaining({
        code: "UNKNOWN_FIELD",
        stepId: "start",
        fieldId: "nonexistent_field",
      }),
    ]);
  });

  it("reports condition fields that are not required", () => {
    const wf: Workflow = {
      title: "Optional Condition Field",
      fields: [{ id: "amount", label: "Amount", type: "number", required: false }],
      steps: [
        {
          type: "condition",
          id: "start",
          if: { field: "amount", op: ">", value: 10 },
          then: "end",
          else: "end",
        },
        { type: "message", id: "end", intent: "done" },
      ],
    };

    const result = validateWorkflow(wf);
    expect(result.valid).toBe(false);
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        code: "CONDITION_FIELD_NOT_REQUIRED",
        stepId: "start",
        fieldId: "amount",
      })
    );
  });

  it("reports > or < used on a text field or with a string value", () => {
    const wf: Workflow = {
      title: "Invalid Operator Types",
      fields: [
        { id: "department", label: "Department", type: "text", required: true },
        { id: "amount", label: "Amount", type: "number", required: true },
      ],
      steps: [
        {
          type: "condition",
          id: "bad-field-type",
          if: { field: "department", op: ">", value: 5 },
          then: "bad-value-type",
          else: "end",
        },
        {
          type: "condition",
          id: "bad-value-type",
          if: { field: "amount", op: "<", value: "100" },
          then: "end",
          else: "end",
        },
        { type: "message", id: "end", intent: "done" },
      ],
    };

    const result = validateWorkflow(wf);
    expect(result.valid).toBe(false);
    const opErrors = result.errors.filter(
      (e) => e.code === "INVALID_CONDITION_OPERATOR_TYPE"
    );
    expect(opErrors).toHaveLength(2);
    expect(opErrors.map((e) => e.stepId)).toEqual([
      "bad-field-type",
      "bad-value-type",
    ]);
  });
});

describe("runWorkflow", () => {
  it("follows condition steps until reaching an approval step", () => {
    const wf = createExpenseWorkflow();
    const result = runWorkflow(wf, { amount: 1500, department: "eng" });

    expect(result.step.id).toBe("director-approval");
    expect(result.step.type).toBe("approval");
    expect(result.visitedStepIds).toEqual([
      "check-high-amount",
      "director-approval",
    ]);
  });

  it("follows chained condition steps until reaching a message step", () => {
    const wf = createExpenseWorkflow();
    const result = runWorkflow(wf, { amount: 50, department: "eng" });

    expect(result.step.id).toBe("auto-approved-msg");
    expect(result.step.type).toBe("message");
    expect(result.visitedStepIds).toEqual([
      "check-high-amount",
      "check-low-amount",
      "auto-approved-msg",
    ]);
  });

  it("handles boundary values for > and < strictly", () => {
    const wf = createExpenseWorkflow();

    // Boundary for > 1000: 1000 is NOT > 1000, so it takes else -> check-low-amount -> manager-approval
    const atUpperBoundary = runWorkflow(wf, { amount: 1000 });
    expect(atUpperBoundary.step.id).toBe("manager-approval");

    // Just above > 1000: 1001 IS > 1000, so it takes then -> director-approval
    const aboveUpperBoundary = runWorkflow(wf, { amount: 1001 });
    expect(aboveUpperBoundary.step.id).toBe("director-approval");

    // Boundary for < 100: 100 is NOT < 100, so it takes else -> manager-approval
    const atLowerBoundary = runWorkflow(wf, { amount: 100 });
    expect(atLowerBoundary.step.id).toBe("manager-approval");

    // Just below < 100: 99 IS < 100, so it takes then -> auto-approved-msg
    const belowLowerBoundary = runWorkflow(wf, { amount: 99 });
    expect(belowLowerBoundary.step.id).toBe("auto-approved-msg");
  });

  it("evaluates == strictly without type coercion", () => {
    const wf: Workflow = {
      title: "Equality Check",
      fields: [{ id: "tier", label: "Tier", type: "text", required: true }],
      steps: [
        {
          type: "condition",
          id: "check-tier",
          if: { field: "tier", op: "==", value: "vip" },
          then: "vip-msg",
          else: "std-msg",
        },
        { type: "message", id: "vip-msg", intent: "vip" },
        { type: "message", id: "std-msg", intent: "standard" },
      ],
    };

    expect(runWorkflow(wf, { tier: "vip" }).step.id).toBe("vip-msg");
    expect(runWorkflow(wf, { tier: "basic" }).step.id).toBe("std-msg");
  });

  it("throws when encountering a loop at runtime", () => {
    const wf: Workflow = {
      title: "Runtime Loop",
      fields: [{ id: "x", label: "X", type: "number", required: true }],
      steps: [
        {
          type: "condition",
          id: "a",
          if: { field: "x", op: "==", value: 1 },
          then: "b",
          else: "end",
        },
        {
          type: "condition",
          id: "b",
          if: { field: "x", op: "==", value: 1 },
          then: "a",
          else: "end",
        },
        { type: "message", id: "end", intent: "done" },
      ],
    };

    expect(() => runWorkflow(wf, { x: 1 })).toThrow(/Loop detected/);
  });
});
