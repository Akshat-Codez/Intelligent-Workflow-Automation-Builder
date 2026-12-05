import { embed } from "ai";
import { getActiveAiProvider, getEmbeddingSpec } from "../lib/ai";
import { planProcess } from "../lib/agents/planner";
import { buildWorkflow } from "../lib/agents/builder";
import { validate } from "../lib/engine/validator";
import { simulate } from "../lib/engine/simulator";

async function main() {
  console.log("Active AI provider:", getActiveAiProvider());

  const processText =
    "An employee submits an expense. If the amount is over $500, the manager must approve it before payment. Otherwise finance pays it directly.";

  const embedSpec = getEmbeddingSpec("query");
  const { embedding } = await embed({
    model: embedSpec.model,
    value: processText,
    providerOptions: embedSpec.providerOptions,
  });
  console.log("Embedding model:", embedSpec.modelId, "dimensions:", embedding.length);
  if (embedding.length !== 1536) {
    throw new Error(`Expected 1536 embedding dimensions, got ${embedding.length}`);
  }

  const planRes = await planProcess(processText);
  console.log("Planner steps:", planRes.plan.steps.length, "tokens:", planRes.usage.totalTokens);

  const buildRes = await buildWorkflow({
    text: processText,
    plan: planRes.plan,
    feedback: [],
  });
  const wf = buildRes.output.workflow;
  const errors = validate(wf);
  const sim = simulate(wf);

  console.log("Workflow:", wf.name, "| nodes:", wf.nodes.length, "| edges:", wf.edges.length);
  console.log("Validation errors:", errors);
  console.log("Simulation:", sim);

  if (errors.length > 0 || sim.issues.length > 0) {
    throw new Error("Generated workflow failed validation or simulation");
  }

  console.log("PASS Gemini end-to-end smoke test (embeddings + planner + builder + validator + simulator)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
