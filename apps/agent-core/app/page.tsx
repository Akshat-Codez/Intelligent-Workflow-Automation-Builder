const endpoints = [
  ["GET", "/api/health", "Service & environment readiness check"],
  ["POST", "/api/workflows/generate", "RAG -> Planner -> Builder -> Validator -> Simulator loop"],
  ["GET", "/api/runs", "List recent workflow runs (optional ?status= filter)"],
  ["GET", "/api/runs/[id]", "Get workflow run details and ordered agent traces"],
  ["POST", "/api/runs/[id]/decision", "Human approve (with optional diffed edits) or reject"],
  ["POST", "/api/runs/[id]/publish", "Publish an approved workflow"],
  ["POST", "/api/runs/[id]/execute", "Start deterministic workflow execution"],
  ["GET", "/api/executions/[id]", "Inspect execution state, history, and approvals"],
  ["POST", "/api/executions/[id]/approve", "Resume paused execution on human decision"],
  ["GET / POST", "/api/rag/documents", "List or ingest company policy / SOP documents"],
  ["DELETE", "/api/rag/documents/[id]", "Remove policy document and cascading vector chunks"],
  ["POST", "/api/rag/search", "Semantic pgvector policy search"],
] as const;

export default function Home() {
  return (
    <main
      style={{
        maxWidth: 880,
        margin: "48px auto",
        padding: "0 24px",
        fontFamily: "system-ui, -apple-system, sans-serif",
        lineHeight: 1.5,
      }}
    >
      <h1 style={{ fontSize: 28, marginBottom: 8 }}>Agent Core + RAG + Execution Engine</h1>
      <p style={{ color: "#555", marginBottom: 24 }}>
        Headless API service powering plain-English workflow planning, pgvector policy grounding,
        structural validation, simulation, and human-in-the-loop execution.
      </p>

      <h2 style={{ fontSize: 18, marginBottom: 12 }}>API Endpoints</h2>
      <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
        {endpoints.map(([method, path, desc]) => (
          <div
            key={path}
            style={{
              display: "grid",
              gridTemplateColumns: "110px 240px 1fr",
              gap: 12,
              padding: "10px 14px",
              borderBottom: "1px solid #f1f5f9",
              fontSize: 14,
              alignItems: "center",
            }}
          >
            <code style={{ fontWeight: 600 }}>{method}</code>
            <code>{path}</code>
            <span style={{ color: "#444" }}>{desc}</span>
          </div>
        ))}
      </div>
    </main>
  );
}
