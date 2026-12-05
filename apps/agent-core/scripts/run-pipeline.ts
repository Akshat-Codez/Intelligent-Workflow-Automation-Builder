import { runPipeline } from "../lib/agents/orchestrator";

const samples: Record<string, string> = {
  // 1. Linear: should pass first try
  linear: `An employee submits a travel receipt. The finance team checks that the receipt is attached. Finance then reimburses the employee through payroll. The process ends.`,

  // 2. Decision + approval: should pass with a branch
  decision: `An employee submits an expense. If the amount is over 500 dollars, the manager must approve it before payment. If it is 500 dollars or less, finance pays it directly. After payment, the employee gets an email confirmation.`,

  // 3. Missing rules: should produce openQuestions (unless RAG policy fills them in)
  missing: `Customers can request a refund. Support reviews the request. If the refund is large, someone senior approves it. Then the refund is issued.`,
};

const key = process.argv[2] ?? "decision";
const text = samples[key];
if (!text) {
  console.log("Usage: npx tsx --env-file=.env.local scripts/run-pipeline.ts [linear|decision|missing]");
  process.exit(1);
}

runPipeline(text).then((r) => console.log(JSON.stringify(r, null, 2)));
