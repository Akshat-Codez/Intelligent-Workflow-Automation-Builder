import { Workflow } from "../lib/engine/schema";
import { validate } from "../lib/engine/validator";
import { simulate } from "../lib/engine/simulator";
import { evaluateCondition, startExecution, resumeExecution } from "../lib/engine/executor";
import { diffWorkflow } from "../lib/engine/diff";
import { chunkText } from "../lib/rag/chunker";

const n = (id: string, type: string, label: string, role: string | null = null) => ({
  id,
  type,
  label,
  role,
  rule: null,
});
const e = (from: string, to: string, condition: string | null = null) => ({
  from,
  to,
  condition,
});

let failures = 0;
const check = (name: string, ok: boolean) => {
  console.log(ok ? "PASS" : "FAIL", name);
  if (!ok) failures++;
};

const good = Workflow.parse({
  name: "Expense approval",
  nodes: [
    n("start", "start", "Employee submits"),
    n("check_amount", "decision", "Amount over 500?"),
    n("manager_approve", "approval", "Manager approves", "manager"),
    n("pay", "task", "Pay employee", "finance"),
    n("end", "end", "Done"),
  ],
  edges: [
    e("start", "check_amount"),
    e("check_amount", "manager_approve", "over 500"),
    e("check_amount", "pay", "500 or less"),
    e("manager_approve", "pay"),
    e("pay", "end"),
  ],
});

const bad = Workflow.parse({
  name: "Broken",
  nodes: [
    n("start", "start", "Begin"),
    n("d", "decision", "Choose path"),
    n("t", "task", "Do something"), // no role
    n("orphan", "task", "Never reached", "ops"),
    n("end", "end", "Finish"),
  ],
  edges: [
    e("start", "d"),
    e("d", "t"),                    // no condition
    e("d", "ghost", "other"),       // unknown node
    e("t", "end"),
  ],
});

const retry = Workflow.parse({
  name: "Retry",
  nodes: [
    n("start", "start", "Begin"),
    n("work", "task", "Do work", "ops"),
    n("check", "decision", "Accepted?"),
    n("end", "end", "Done"),
  ],
  edges: [
    e("start", "work"),
    e("work", "check"),
    e("check", "work", "rejected"),
    e("check", "end", "accepted"),
  ],
});

const stuck = Workflow.parse({
  name: "Stuck",
  nodes: [
    n("start", "start", "Begin"),
    n("a", "task", "A", "ops"),
    n("b", "task", "B", "ops"),
    n("end", "end", "Never"),
  ],
  edges: [e("start", "a"), e("a", "b"), e("b", "a")],
});

const goodErrors = validate(good);
const badErrors = validate(bad);
console.log("good errors:", goodErrors);
console.log("bad errors:", badErrors);

check("good graph is valid", goodErrors.length === 0);
check("bad graph reports unknown node", badErrors.some((x) => x.includes("ghost")));
check("bad graph reports missing owner", badErrors.some((x) => x.includes("no owner")));
check(
  "bad graph reports unreachable node",
  badErrors.some((x) => x.includes("unreachable") || x.includes("never be reached"))
);
check("retry loop passes simulation", simulate(retry).issues.length === 0);
check("stuck loop fails simulation", simulate(stuck).issues.length > 0);

// Execution engine tests
const lowAmountExec = startExecution(good, { amount: 200 });
check("executor auto-completes <= 500 path", lowAmountExec.status === "completed");

const highAmountExec = startExecution(good, { amount: 750 });
check(
  "executor pauses for manager approval on > 500 path",
  highAmountExec.status === "waiting_approval" &&
    highAmountExec.pendingApproval?.nodeId === "manager_approve"
);

const resumedApproved = resumeExecution(good, highAmountExec, "approve", "Looks valid");
check("executor completes after human approval", resumedApproved.status === "completed");

const resumedRejected = resumeExecution(good, highAmountExec, "reject", "Missing receipt");
check("executor stops as rejected when human rejects", resumedRejected.status === "rejected");

const loopExec = startExecution(stuck);
check(
  "executor loop guard stops stuck workflow",
  loopExec.status === "failed" && Boolean(loopExec.error?.includes("loop guard"))
);

const longDoc = Array.from({ length: 12 }, (_, i) => `Section ${i + 1}: Policy rule ${i + 1}.`).join("\n\n");
const chunks = chunkText(longDoc, { maxChars: 120, overlapChars: 30 });
check("rag chunker splits long text into multiple chunks", chunks.length > 1);
check("rag chunker respects maxChars", chunks.every((c) => c.length <= 120));

check(
  "executor parses comma-formatted currency thresholds",
  evaluateCondition("over $1,000", { amount: 1250 }) &&
    !evaluateCondition("over $1,000", { amount: 750 })
);
check(
  "executor evaluates compound range '> $250 and <= $2500'",
  evaluateCondition("> $250 and <= $2500", { amount: 750 }) &&
    !evaluateCondition("> $250 and <= $2500", { amount: 250 }) &&
    !evaluateCondition("> $250 and <= $2500", { amount: 3000 })
);
check(
  "executor evaluates inclusive range '$100 to $1,000'",
  evaluateCondition("$100 to $1,000", { amount: 500 }) &&
    !evaluateCondition("$100 to $1,000", { amount: 50 })
);
check(
  "executor matches named numeric context key",
  evaluateCondition("days > 5", { amount: 100, days: 7 }) &&
    !evaluateCondition("days > 5", { amount: 100, days: 2 })
);

const editedGood = {
  ...good,
  nodes: good.nodes.map((node) =>
    node.id === "pay" ? { ...node, role: "finance_ops" } : node
  ),
};
const wfDiff = diffWorkflow(good, editedGood);
check(
  "diffWorkflow detects updated node role",
  wfDiff.changed && wfDiff.updatedNodes.includes("pay") && wfDiff.addedNodes.length === 0
);

if (failures > 0) process.exit(1);
