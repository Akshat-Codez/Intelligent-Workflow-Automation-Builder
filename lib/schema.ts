import { z } from "zod";

export const WorkflowFieldSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  type: z.enum(["text", "number"]),
  required: z.boolean(),
});

export const ConditionStepSchema = z.object({
  type: z.literal("condition"),
  id: z.string().min(1),
  if: z.object({
    field: z.string().min(1),
    op: z.enum([">", "<", "=="]),
    value: z.union([z.string(), z.number()]),
  }),
  then: z.string().min(1),
  else: z.string().min(1),
});

export const ApprovalStepSchema = z.object({
  type: z.literal("approval"),
  id: z.string().min(1),
  role: z.string().min(1),
  onApprove: z.string().min(1),
  onReject: z.string().min(1),
});

export const MessageStepSchema = z.object({
  type: z.literal("message"),
  id: z.string().min(1),
  intent: z.string().min(1),
});

export const WorkflowStepSchema = z.discriminatedUnion("type", [
  ConditionStepSchema,
  ApprovalStepSchema,
  MessageStepSchema,
]);

// The first step (steps[0]) is the start of the workflow.
export const WorkflowSchema = z.object({
  title: z.string().min(1),
  fields: z.array(WorkflowFieldSchema),
  steps: z.array(WorkflowStepSchema).min(1),
});

export type WorkflowField = z.infer<typeof WorkflowFieldSchema>;
export type ConditionStep = z.infer<typeof ConditionStepSchema>;
export type ApprovalStep = z.infer<typeof ApprovalStepSchema>;
export type MessageStep = z.infer<typeof MessageStepSchema>;
export type WorkflowStep = z.infer<typeof WorkflowStepSchema>;
export type Workflow = z.infer<typeof WorkflowSchema>;
