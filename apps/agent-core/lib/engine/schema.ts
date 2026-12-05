import { z } from "zod";

export const NodeType = z.enum(["start", "task", "decision", "approval", "end"]);

export const WorkflowNode = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/, "lowercase letters, numbers, underscores"),
  type: NodeType,
  label: z.string().min(1),
  role: z.string().nullable(), // who does it; required for task/approval (checked by validator)
  rule: z.string().nullable(), // business rule in plain English
});

export const WorkflowEdge = z.object({
  from: z.string(),
  to: z.string(),
  condition: z.string().nullable(), // required when "from" is a decision (checked by validator)
});

export const Workflow = z.object({
  name: z.string().min(1),
  nodes: z.array(WorkflowNode).min(2),
  edges: z.array(WorkflowEdge),
});

export const BuilderOutput = z.object({
  workflow: Workflow,
  openQuestions: z.array(z.string()), // missing rules the human must answer
  assumptions: z.array(z.string()),   // things the AI guessed or cited from policy docs
});

export type Workflow = z.infer<typeof Workflow>;
export type WorkflowNode = z.infer<typeof WorkflowNode>;
export type WorkflowEdge = z.infer<typeof WorkflowEdge>;
export type BuilderOutput = z.infer<typeof BuilderOutput>;
