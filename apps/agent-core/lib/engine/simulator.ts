import { Workflow } from "./schema";

const MAX_STEPS = 50; // loop guard: longer runs count as loops
const RUNS = 200;     // number of random walks

export function simulate(wf: Workflow) {
  const issues: string[] = [];
  const start = wf.nodes.find((n) => n.type === "start");
  if (!start) return { issues: ["No start node"], reachedEndRate: 0, loopRuns: 0 };

  const byId = new Map(wf.nodes.map((n) => [n.id, n]));
  let reachedEnd = 0;
  let loopRuns = 0;

  for (let r = 0; r < RUNS; r++) {
    let cur = start.id;
    let steps = 0;
    let finished = false;

    while (steps < MAX_STEPS) {
      steps++;
      const node = byId.get(cur);
      if (!node) break;                       // bad edge: validator reports it
      if (node.type === "end") { reachedEnd++; finished = true; break; }

      const outs = wf.edges.filter((e) => e.from === cur);
      if (outs.length === 0) break;           // dead end: validator reports it

      cur = outs[Math.floor(Math.random() * outs.length)].to; // random branch
    }

    if (!finished && steps >= MAX_STEPS) loopRuns++;
  }

  if (reachedEnd === 0) issues.push("Simulation never reached an end node");
  if (loopRuns > 0) issues.push(`Possible infinite loop in ${loopRuns}/${RUNS} simulated runs`);

  return { issues, reachedEndRate: reachedEnd / RUNS, loopRuns };
}
