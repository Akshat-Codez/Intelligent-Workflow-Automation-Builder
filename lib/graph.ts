import type { Workflow } from "./schema";

export interface ReactFlowNode {
  id: string;
  type?: string;
  position: { x: number; y: number };
  data: {
    label: string;
    stepType: "trigger" | "condition" | "approval" | "message";
    detail?: string;
  };
}

export interface ReactFlowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface ReactFlowGraph {
  nodes: ReactFlowNode[];
  edges: ReactFlowEdge[];
}

export function workflowToReactFlow(workflow: Workflow): ReactFlowGraph {
  const nodes: ReactFlowNode[] = [
    {
      id: "trigger",
      position: { x: 250, y: 0 },
      data: {
        label: `Start: ${workflow.title}`,
        stepType: "trigger",
        detail: `${workflow.fields.length} form field(s)`,
      },
    },
  ];

  const edges: ReactFlowEdge[] = [];
  if (workflow.steps.length > 0) {
    edges.push({
      id: `trigger->${workflow.steps[0].id}`,
      source: "trigger",
      target: workflow.steps[0].id,
      label: "start",
    });
  }

  workflow.steps.forEach((step, index) => {
    const y = (index + 1) * 130;
    const x = 250;

    if (step.type === "condition") {
      nodes.push({
        id: step.id,
        position: { x, y },
        data: {
          label: `If ${step.if.field} ${step.if.op} ${String(step.if.value)}`,
          stepType: "condition",
          detail: step.id,
        },
      });
      edges.push(
        {
          id: `${step.id}->${step.then}:then`,
          source: step.id,
          target: step.then,
          label: "true",
        },
        {
          id: `${step.id}->${step.else}:else`,
          source: step.id,
          target: step.else,
          label: "false",
        }
      );
    } else if (step.type === "approval") {
      nodes.push({
        id: step.id,
        position: { x, y },
        data: {
          label: `Approval (${step.role})`,
          stepType: "approval",
          detail: step.id,
        },
      });
      edges.push(
        {
          id: `${step.id}->${step.onApprove}:approve`,
          source: step.id,
          target: step.onApprove,
          label: "approve",
        },
        {
          id: `${step.id}->${step.onReject}:reject`,
          source: step.id,
          target: step.onReject,
          label: "reject",
        }
      );
    } else {
      nodes.push({
        id: step.id,
        position: { x, y },
        data: {
          label: `Message: ${step.intent}`,
          stepType: "message",
          detail: step.id,
        },
      });
    }
  });

  return { nodes, edges };
}
