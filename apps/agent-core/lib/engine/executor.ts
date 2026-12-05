import type { Workflow, WorkflowEdge } from "./schema";

const MAX_EXECUTION_STEPS = 50;

export type ExecutionStatus =
  | "running"
  | "waiting_approval"
  | "completed"
  | "rejected"
  | "failed";

export type HistoryEntry = {
  step: number;
  nodeId: string;
  nodeType: string;
  label: string;
  role: string | null;
  action: "started" | "executed" | "branched" | "paused_for_approval" | "approved" | "rejected" | "completed" | "failed";
  outcome?: string;
  timestamp: string;
};

export type PendingApproval = {
  nodeId: string;
  role: string;
  rule: string | null;
  summary: string;
};

export type ExecutionState = {
  status: ExecutionStatus;
  currentNodeId: string | null;
  context: Record<string, unknown>;
  branchOverrides: Record<string, string>;
  history: HistoryEntry[];
  pendingApproval?: PendingApproval;
  error?: string;
};

function nowIso() {
  return new Date().toISOString();
}

function findNumericForCondition(
  cond: string,
  context: Record<string, unknown>
): number | null {
  // Prefer a numeric context key explicitly named in the condition (e.g. "days > 5")
  for (const [key, val] of Object.entries(context)) {
    if (typeof val === "number" && Number.isFinite(val) && cond.includes(key.toLowerCase())) {
      return val;
    }
  }
  for (const key of ["amount", "total", "value", "refundAmount", "days", "count"]) {
    const val = context[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
  }
  for (const val of Object.values(context)) {
    if (typeof val === "number" && Number.isFinite(val)) return val;
  }
  return null;
}

const NUM_TOKEN = /-?\d{1,3}(?:,\d{3})+|-?\d+(?:\.\d+)?/;

function parseNum(raw: string): number {
  return Number(raw.replace(/,/g, ""));
}

function evaluateSingleNumericClause(clause: string, numericVal: number): boolean | null {
  const numMatch = clause.match(NUM_TOKEN);
  if (!numMatch) return null;
  const threshold = parseNum(numMatch[0]);
  if (!Number.isFinite(threshold)) return null;

  if (/(>=|at least|or more|or above|minimum)/.test(clause)) return numericVal >= threshold;
  if (/(<=|or less|or below|at most|up to|no more than|not over)/.test(clause)) return numericVal <= threshold;
  if (/(>|over|above|greater than|more than|exceeds?)/.test(clause)) return numericVal > threshold;
  if (/(<|under|below|less than|fewer than)/.test(clause)) return numericVal < threshold;
  if (/(=|equals?)/.test(clause)) return numericVal === threshold;
  return null;
}

/**
 * Deterministic, eval-free condition matcher for decision edges.
 */
export function evaluateCondition(
  condition: string,
  context: Record<string, unknown>
): boolean {
  const cond = condition.trim().toLowerCase();
  if (!cond) return false;

  // 1. Numeric threshold & range expressions (e.g. "> $250 and <= $2500", "$100 to $1,000", "over $1,000")
  if (NUM_TOKEN.test(cond)) {
    const numericVal = findNumericForCondition(cond, context);
    if (numericVal !== null) {
      // Explicit inclusive range without comparison operators (e.g. "$100 to $1,000", "between 100 and 500")
      if (!/[<>]=?/.test(cond)) {
        const rangeMatch = cond.match(
          /(?:between\s+)?\$?\s*(-?\d{1,3}(?:,\d{3})+|-?\d+(?:\.\d+)?)\s*(?:to|and|-)\s*\$?\s*(-?\d{1,3}(?:,\d{3})+|-?\d+(?:\.\d+)?)/
        );
        if (rangeMatch) {
          const low = parseNum(rangeMatch[1]);
          const high = parseNum(rangeMatch[2]);
          if (Number.isFinite(low) && Number.isFinite(high)) {
            return numericVal >= Math.min(low, high) && numericVal <= Math.max(low, high);
          }
        }
      }

      // Compound conjunctions (e.g. "> $250 and <= $2500")
      const clauses = cond.split(/\s+(?:and|&&)\s+/).map((c) => c.trim()).filter(Boolean);
      const results = clauses.map((c) => evaluateSingleNumericClause(c, numericVal));
      if (results.length > 0 && results.every((r) => r !== null)) {
        return results.every(Boolean);
      }
    }
  }

  // 2. Boolean / string key-value or keyword matching against context
  for (const [k, v] of Object.entries(context)) {
    const keyLower = k.toLowerCase();
    if (typeof v === "boolean") {
      if (cond === keyLower || cond.includes(keyLower)) return v;
      if (v && /^(yes|true|accepted|approved|valid|eligible)$/.test(cond)) return true;
      if (!v && /^(no|false|rejected|denied|invalid|ineligible)$/.test(cond)) return true;
    }
    if (typeof v === "string") {
      const valLower = v.trim().toLowerCase();
      if (valLower && (cond === valLower || cond.includes(valLower))) return true;
    }
  }

  return false;
}

function pickDecisionEdge(
  nodeId: string,
  outs: WorkflowEdge[],
  context: Record<string, unknown>,
  branchOverrides: Record<string, string>
): WorkflowEdge | null {
  const override = branchOverrides[nodeId]?.trim().toLowerCase();
  if (override) {
    const overridden = outs.find((e) => (e.condition ?? "").trim().toLowerCase() === override);
    if (overridden) return overridden;
  }

  for (const edge of outs) {
    if (edge.condition && evaluateCondition(edge.condition, context)) {
      return edge;
    }
  }

  // Fallback to explicit default/otherwise/else branch if present
  const fallback = outs.find((e) =>
    /^(else|otherwise|default)$/i.test((e.condition ?? "").trim())
  );
  return fallback ?? null;
}

function advanceExecution(wf: Workflow, initialState: ExecutionState): ExecutionState {
  const state: ExecutionState = {
    ...initialState,
    history: [...initialState.history],
    pendingApproval: undefined,
    error: undefined,
  };

  const byId = new Map(wf.nodes.map((n) => [n.id, n]));
  const startStepCount = state.history.length;
  let steps = startStepCount;

  while (state.currentNodeId) {
    if (steps - startStepCount >= MAX_EXECUTION_STEPS) {
      state.status = "failed";
      state.error = `Execution stopped after ${MAX_EXECUTION_STEPS} steps (loop guard triggered)`;
      state.history.push({
        step: ++steps,
        nodeId: state.currentNodeId,
        nodeType: byId.get(state.currentNodeId)?.type ?? "unknown",
        label: byId.get(state.currentNodeId)?.label ?? "Unknown",
        role: null,
        action: "failed",
        outcome: state.error,
        timestamp: nowIso(),
      });
      return state;
    }

    const node = byId.get(state.currentNodeId);
    if (!node) {
      state.status = "failed";
      state.error = `Unknown node "${state.currentNodeId}"`;
      return state;
    }

    const outs = wf.edges.filter((e) => e.from === node.id);

    if (node.type === "end") {
      state.status = "completed";
      state.history.push({
        step: ++steps,
        nodeId: node.id,
        nodeType: node.type,
        label: node.label,
        role: node.role,
        action: "completed",
        timestamp: nowIso(),
      });
      return state;
    }

    if (node.type === "approval") {
      const role = node.role ?? "reviewer";
      const summary = `${node.label} (owner: ${role})${node.rule ? ` — ${node.rule}` : ""}`;
      state.status = "waiting_approval";
      state.pendingApproval = {
        nodeId: node.id,
        role,
        rule: node.rule,
        summary,
      };
      state.history.push({
        step: ++steps,
        nodeId: node.id,
        nodeType: node.type,
        label: node.label,
        role,
        action: "paused_for_approval",
        outcome: summary,
        timestamp: nowIso(),
      });
      return state;
    }

    if (node.type === "decision") {
      const chosen = pickDecisionEdge(node.id, outs, state.context, state.branchOverrides);
      if (!chosen) {
        state.status = "failed";
        state.error = `No branch matched for decision "${node.id}" with current input context`;
        state.history.push({
          step: ++steps,
          nodeId: node.id,
          nodeType: node.type,
          label: node.label,
          role: node.role,
          action: "failed",
          outcome: state.error,
          timestamp: nowIso(),
        });
        return state;
      }
      state.history.push({
        step: ++steps,
        nodeId: node.id,
        nodeType: node.type,
        label: node.label,
        role: node.role,
        action: "branched",
        outcome: `${chosen.condition ?? "next"} -> ${chosen.to}`,
        timestamp: nowIso(),
      });
      state.currentNodeId = chosen.to;
      continue;
    }

    // start or task
    if (outs.length === 0) {
      state.status = "failed";
      state.error = `Node "${node.id}" has no outgoing edge`;
      return state;
    }

    state.history.push({
      step: ++steps,
      nodeId: node.id,
      nodeType: node.type,
      label: node.label,
      role: node.role,
      action: node.type === "start" ? "started" : "executed",
      timestamp: nowIso(),
    });
    state.currentNodeId = outs[0].to;
  }

  return state;
}

export function startExecution(
  wf: Workflow,
  input: Record<string, unknown> = {},
  branchOverrides: Record<string, string> = {}
): ExecutionState {
  const startNode = wf.nodes.find((n) => n.type === "start");
  if (!startNode) {
    return {
      status: "failed",
      currentNodeId: null,
      context: input,
      branchOverrides,
      history: [],
      error: "Workflow has no start node",
    };
  }

  return advanceExecution(wf, {
    status: "running",
    currentNodeId: startNode.id,
    context: input,
    branchOverrides,
    history: [],
  });
}

export function resumeExecution(
  wf: Workflow,
  state: ExecutionState,
  decision: "approve" | "reject",
  comment?: string
): ExecutionState {
  if (state.status !== "waiting_approval" || !state.currentNodeId) {
    return {
      ...state,
      status: "failed",
      error: `Cannot resume execution in status "${state.status}"`,
    };
  }

  const byId = new Map(wf.nodes.map((n) => [n.id, n]));
  const node = byId.get(state.currentNodeId);
  const outs = wf.edges.filter((e) => e.from === state.currentNodeId);
  const stepNum = state.history.length + 1;

  if (decision === "reject") {
    const rejectEdge = outs.find((e) =>
      /reject|denied|decline|no|fail/i.test(e.condition ?? "")
    );
    const updatedHistory: HistoryEntry[] = [
      ...state.history,
      {
        step: stepNum,
        nodeId: state.currentNodeId,
        nodeType: node?.type ?? "approval",
        label: node?.label ?? state.currentNodeId,
        role: node?.role ?? null,
        action: "rejected",
        outcome: comment ?? "Rejected by human approver",
        timestamp: nowIso(),
      },
    ];

    if (rejectEdge) {
      return advanceExecution(wf, {
        ...state,
        status: "running",
        currentNodeId: rejectEdge.to,
        history: updatedHistory,
      });
    }

    return {
      ...state,
      status: "rejected",
      history: updatedHistory,
      pendingApproval: undefined,
    };
  }

  // Approve path
  const approveEdge =
    outs.find((e) => /approve|accept|yes|pass/i.test(e.condition ?? "")) ?? outs[0];

  const updatedHistory: HistoryEntry[] = [
    ...state.history,
    {
      step: stepNum,
      nodeId: state.currentNodeId,
      nodeType: node?.type ?? "approval",
      label: node?.label ?? state.currentNodeId,
      role: node?.role ?? null,
      action: "approved",
      outcome: comment ?? "Approved by human approver",
      timestamp: nowIso(),
    },
  ];

  if (!approveEdge) {
    return {
      ...state,
      status: "completed",
      history: updatedHistory,
      pendingApproval: undefined,
    };
  }

  return advanceExecution(wf, {
    ...state,
    status: "running",
    currentNodeId: approveEdge.to,
    history: updatedHistory,
  });
}
