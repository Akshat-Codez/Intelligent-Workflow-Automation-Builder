import type { Workflow, WorkflowEdge } from "./schema";

export type WorkflowDiff = {
  changed: boolean;
  nameChanged: boolean;
  addedNodes: string[];
  removedNodes: string[];
  updatedNodes: string[];
  addedEdges: string[];
  removedEdges: string[];
};

function edgeKey(e: WorkflowEdge): string {
  return `${e.from}->${e.to}:${e.condition ?? ""}`;
}

/**
 * Computes a concise structural diff between AI-generated and human-edited workflows.
 */
export function diffWorkflow(before: Workflow | null | undefined, after: Workflow): WorkflowDiff {
  if (!before) {
    return {
      changed: true,
      nameChanged: true,
      addedNodes: after.nodes.map((n) => n.id),
      removedNodes: [],
      updatedNodes: [],
      addedEdges: after.edges.map(edgeKey),
      removedEdges: [],
    };
  }

  const beforeNodes = new Map(before.nodes.map((n) => [n.id, n]));
  const afterNodes = new Map(after.nodes.map((n) => [n.id, n]));

  const addedNodes = after.nodes.filter((n) => !beforeNodes.has(n.id)).map((n) => n.id);
  const removedNodes = before.nodes.filter((n) => !afterNodes.has(n.id)).map((n) => n.id);
  const updatedNodes = after.nodes
    .filter((n) => {
      const prev = beforeNodes.get(n.id);
      return prev && JSON.stringify(prev) !== JSON.stringify(n);
    })
    .map((n) => n.id);

  const beforeEdges = new Set(before.edges.map(edgeKey));
  const afterEdges = new Set(after.edges.map(edgeKey));

  const addedEdges = [...afterEdges].filter((k) => !beforeEdges.has(k));
  const removedEdges = [...beforeEdges].filter((k) => !afterEdges.has(k));
  const nameChanged = before.name !== after.name;

  const changed =
    nameChanged ||
    addedNodes.length > 0 ||
    removedNodes.length > 0 ||
    updatedNodes.length > 0 ||
    addedEdges.length > 0 ||
    removedEdges.length > 0;

  return {
    changed,
    nameChanged,
    addedNodes,
    removedNodes,
    updatedNodes,
    addedEdges,
    removedEdges,
  };
}
