import { Workflow } from "./schema";

export function validate(wf: Workflow): string[] {
  const errors: string[] = [];
  const ids = new Set(wf.nodes.map((n) => n.id));

  if (ids.size !== wf.nodes.length) errors.push("Two or more nodes share the same id");

  const starts = wf.nodes.filter((n) => n.type === "start");
  if (starts.length !== 1) errors.push(`Need exactly 1 start node, found ${starts.length}`);
  if (!wf.nodes.some((n) => n.type === "end")) errors.push("Need at least 1 end node");

  for (const e of wf.edges) {
    if (!ids.has(e.from)) errors.push(`Edge starts at unknown node "${e.from}"`);
    if (!ids.has(e.to)) errors.push(`Edge points to unknown node "${e.to}"`);
  }

  const outgoing = (id: string) => wf.edges.filter((e) => e.from === id);

  for (const n of wf.nodes) {
    const outs = outgoing(n.id);

    if (n.type === "end" && outs.length > 0) errors.push(`End node "${n.id}" has outgoing edges`);
    if (n.type !== "end" && outs.length === 0) errors.push(`"${n.id}" is a dead end`);

    if (n.type === "decision") {
      if (outs.length < 2) errors.push(`Decision "${n.id}" needs at least 2 branches`);
      if (outs.some((e) => !e.condition))
        errors.push(`Decision "${n.id}" has a branch with no condition label`);
    }

    if ((n.type === "task" || n.type === "approval") && !n.role)
      errors.push(`"${n.id}" has no owner (role is missing)`);
  }

  // Reachability from start (breadth-first search)
  if (starts.length === 1) {
    const seen = new Set<string>([starts[0].id]);
    const queue = [starts[0].id];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const e of outgoing(cur)) {
        if (!seen.has(e.to)) {
          seen.add(e.to);
          queue.push(e.to);
        }
      }
    }
    for (const n of wf.nodes)
      if (!seen.has(n.id)) errors.push(`"${n.id}" can never be reached from start`);
  }

  return errors; // empty = structurally valid
}
