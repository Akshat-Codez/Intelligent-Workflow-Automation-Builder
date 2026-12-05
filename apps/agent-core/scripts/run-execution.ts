import { Workflow } from "../lib/engine/schema";
import { validate } from "../lib/engine/validator";
import { simulate } from "../lib/engine/simulator";
import { startExecution, resumeExecution } from "../lib/engine/executor";

const amountArg = Number(process.argv[2] ?? "750");
const decisionArg = (process.argv[3] ?? "approve") as "approve" | "reject";

const sampleWorkflow = Workflow.parse({
  name: "Expense Reimbursement",
  nodes: [
    { id: "start", type: "start", label: "Employee submits expense", role: null, rule: null },
    { id: "check_amount", type: "decision", label: "Amount over $500?", role: null, rule: "Threshold $500" },
    { id: "manager_approve", type: "approval", label: "Manager approves expense", role: "manager", rule: "Required over $500" },
    { id: "finance_pay", type: "task", label: "Reimburse via payroll", role: "finance", rule: "Within 5 business days" },
    { id: "end", type: "end", label: "Reimbursement complete", role: null, rule: null },
  ],
  edges: [
    { from: "start", to: "check_amount", condition: null },
    { from: "check_amount", to: "manager_approve", condition: "over 500" },
    { from: "check_amount", to: "finance_pay", condition: "500 or less" },
    { from: "manager_approve", to: "finance_pay", condition: null },
    { from: "finance_pay", to: "end", condition: null },
  ],
});

const errors = validate(sampleWorkflow);
const sim = simulate(sampleWorkflow);
console.log("Validation errors:", errors);
console.log("Simulation:", sim);

let state = startExecution(sampleWorkflow, { amount: amountArg });
console.log("\nAfter startExecution({ amount:", amountArg, "}):", JSON.stringify(state, null, 2));

if (state.status === "waiting_approval") {
  state = resumeExecution(sampleWorkflow, state, decisionArg, `CLI decision: ${decisionArg}`);
  console.log("\nAfter resumeExecution(", decisionArg, "):", JSON.stringify(state, null, 2));
}
