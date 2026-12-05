"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Background,
  Controls,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Check, Play, Save, Sparkles, X } from "lucide-react";
import { apiFetch } from "../lib/supabase";

interface WorkflowField {
  id: string;
  label: string;
  type: "text" | "number";
  required: boolean;
}

interface WorkflowDefinition {
  title: string;
  fields: WorkflowField[];
  steps: Array<Record<string, unknown>>;
}

interface RunRow {
  id: string;
  workflow_id: string;
  data: Record<string, unknown>;
  current_step: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

interface AuditLogRow {
  id: string;
  event: string;
  created_at: string;
}

interface AgentTraceRow {
  agent: string;
  action: string;
  attempt?: number;
  result: Record<string, unknown>;
}

const PRESETS = [
  {
    label: "Travel Expense Approval",
    prompt:
      "If travel expense amount is above $200, require manager approval; on approve send approval confirmation, on reject send rejection notice; otherwise auto-approve and send confirmation.",
  },
  {
    label: "IT Hardware Request",
    prompt:
      "If IT hardware cost is above $500, require IT manager approval; on approve send approval confirmation, on reject send rejection notice; otherwise auto-approve and send confirmation.",
  },
  {
    label: "Customer Refund Escalation",
    prompt:
      "If customer refund amount is above $100, require support lead approval; on approve send refund confirmation, on reject send rejection notice; otherwise auto-approve and send confirmation.",
  },
];

export function AutomationStudio({ accessToken }: { accessToken?: string }) {
  const [prompt, setPrompt] = useState(PRESETS[0].prompt);
  const [definition, setDefinition] = useState<WorkflowDefinition | null>(null);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [compileMode, setCompileMode] = useState<string>("");
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [agentTrace, setAgentTrace] = useState<AgentTraceRow[]>([]);
  const [savedWorkflowId, setSavedWorkflowId] = useState<string>("");
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("");
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [finalMessage, setFinalMessage] = useState<string>("");
  const [approverComment, setApproverComment] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRuns = useCallback(async () => {
    const res = await apiFetch("/api/runs", accessToken);
    if (res.ok) {
      const list = (await res.json()) as RunRow[];
      setRuns(list);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  async function loadRunDetail(id: string) {
    setSelectedRunId(id);
    const res = await apiFetch(`/api/submissions/${id}`, accessToken);
    if (res.ok) {
      const json = (await res.json()) as { audit_logs?: AuditLogRow[] };
      setAuditLogs(json.audit_logs ?? []);
    }
  }

  async function handleCompile(submittedAnswers?: Record<string, string>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const cleanedAnswers = submittedAnswers
        ? Object.fromEntries(
            Object.entries(submittedAnswers)
              .map(([k, v]) => [k, v.trim()])
              .filter(([, v]) => v.length > 0)
          )
        : undefined;

      const res = await apiFetch("/api/compile", accessToken, {
        method: "POST",
        body: JSON.stringify({
          prompt,
          ...(cleanedAnswers && Object.keys(cleanedAnswers).length > 0
            ? { answers: cleanedAnswers }
            : {}),
        }),
      });
      const json = (await res.json()) as {
        status?: "needs_clarification" | "compiled" | "failed";
        definition?: WorkflowDefinition;
        graph?: { nodes: Node[]; edges: Edge[] };
        questions?: string[];
        trace?: AgentTraceRow[];
        errors?: string[];
        mode?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to compile workflow.");
        return;
      }

      setCompileMode(json.mode ?? "");
      setAgentTrace(json.trace ?? []);

      if (json.status === "needs_clarification") {
        setQuestions(json.questions ?? []);
        setDefinition(null);
        setNodes([]);
        setEdges([]);
        setNotice("Planner needs clarification before generating workflow.");
        return;
      }

      if (json.status === "failed" || !json.definition || !json.graph) {
        setQuestions([]);
        setError(
          json.errors?.join("; ") ||
            "Agent could not produce a valid workflow within 3 attempts."
        );
        return;
      }

      setQuestions([]);
      setAnswers({});
      setDefinition(json.definition);
      setNodes(json.graph.nodes);
      setEdges(json.graph.edges);
      setSavedWorkflowId("");
      setFormValues({});
      setNotice(`Compiled (${json.mode}).`);
    } catch {
      setError("Network error while compiling workflow.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveWorkflow() {
    if (!definition) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch("/api/workflows", accessToken, {
        method: "POST",
        body: JSON.stringify(definition),
      });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !json.id) {
        setError(json.error ?? "Failed to save workflow.");
        return;
      }
      setSavedWorkflowId(json.id);
      setNotice("Workflow saved.");
    } catch {
      setError("Network error while saving workflow.");
    } finally {
      setBusy(false);
    }
  }

  function autoFill(highPath: boolean) {
    if (!definition) {
      return;
    }
    const next: Record<string, string> = {};
    for (const field of definition.fields) {
      next[field.id] =
        field.type === "number"
          ? highPath
            ? "650"
            : "50"
          : highPath
            ? "Client travel flight"
            : "Local cab";
    }
    setFormValues(next);
  }

  async function handleExecute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!definition || !savedWorkflowId) {
      setError("Save the compiled workflow first before executing.");
      return;
    }
    setBusy(true);
    setError("");
    setFinalMessage("");
    try {
      const data: Record<string, unknown> = {};
      for (const field of definition.fields) {
        const raw = formValues[field.id] ?? "";
        if (!raw.trim()) {
          continue;
        }
        data[field.id] = field.type === "number" ? Number(raw) : raw.trim();
      }
      const res = await apiFetch("/api/execute", accessToken, {
        method: "POST",
        body: JSON.stringify({ workflowId: savedWorkflowId, data }),
      });
      const json = (await res.json()) as {
        submission?: RunRow;
        finalMessage?: string | null;
        error?: string;
      };
      if (!res.ok || !json.submission) {
        setError(json.error ?? "Execution failed.");
        return;
      }
      if (json.finalMessage) {
        setFinalMessage(json.finalMessage);
      }
      setNotice(`Run status: ${json.submission.status}`);
      await loadRuns();
      await loadRunDetail(json.submission.id);
    } catch {
      setError("Network error while executing workflow.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResume(run: RunRow, decision: "approve" | "reject") {
    if (!run.current_step) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch("/api/resume", accessToken, {
        method: "POST",
        body: JSON.stringify({
          submissionId: run.id,
          stepId: run.current_step,
          decision,
          approverComment: approverComment.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        submission?: RunRow;
        finalMessage?: string | null;
        error?: string;
      };
      if (!res.ok || !json.submission) {
        setError(json.error ?? "Resume failed.");
        return;
      }
      setApproverComment("");
      if (json.finalMessage) {
        setFinalMessage(json.finalMessage);
      }
      setNotice(`Run ${json.submission.status}.`);
      await loadRuns();
      await loadRunDetail(run.id);
    } catch {
      setError("Network error while resuming run.");
    } finally {
      setBusy(false);
    }
  }

  const pendingRuns = runs.filter((r) => r.status === "pending");

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      {error && (
        <p className="warning-banner" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="demo-badge" role="status">
          <i /> {notice}
        </p>
      )}

      <section className="card">
        <div className="section-head">
          <div>
            <h2>1. Workflow Studio</h2>
            <p>
              Describe a process in plain English, compile to strict JSON, and
              preview the React Flow graph.
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="button button-white"
                onClick={() => setPrompt(preset.prompt)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="view-body fields">
          <label>
            Workflow description
            <textarea
              rows={3}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
            />
          </label>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="button button-primary"
              disabled={busy}
              onClick={() => handleCompile()}
            >
              <Sparkles size={15} /> Compile Workflow
            </button>
            {definition && (
              <button
                type="button"
                className="button button-white"
                disabled={busy}
                onClick={handleSaveWorkflow}
              >
                <Save size={15} />{" "}
                {savedWorkflowId
                  ? `Saved (${savedWorkflowId.slice(0, 8)})`
                  : "Save Workflow"}
              </button>
            )}
            {compileMode && (
              <span
                className={
                  compileMode === "fallback" ? "warning-banner" : "demo-badge"
                }
                style={{ padding: "5px 10px", margin: 0 }}
              >
                {compileMode === "fallback"
                  ? "Fallback mode (no OPENAI_API_KEY — deterministic compiler)"
                  : "OpenAI mode"}
              </span>
            )}
          </div>
        </div>

        {questions.length > 0 && (
          <div
            className="view-body fields"
            style={{ borderTop: "1px solid var(--line)" }}
          >
            <strong>Planner questions (missing rules):</strong>
            {questions.map((question) => (
              <label key={question}>
                {question}
                <input
                  type="text"
                  value={answers[question] ?? ""}
                  onChange={(event) =>
                    setAnswers((prev) => ({
                      ...prev,
                      [question]: event.target.value,
                    }))
                  }
                  placeholder="Provide rule details..."
                />
              </label>
            ))}
            <button
              type="button"
              className="button button-primary"
              disabled={busy}
              onClick={() => handleCompile(answers)}
            >
              Submit Answers &amp; Compile
            </button>
          </div>
        )}

        {agentTrace.length > 0 && (
          <div
            className="view-body fields"
            style={{ borderTop: "1px solid var(--line)" }}
          >
            <strong>Agent trace ({agentTrace.length} steps):</strong>
            <ul style={{ margin: 0, paddingLeft: "18px" }}>
              {agentTrace.map((item, idx) => (
                <li key={`${item.agent}-${item.action}-${idx}`}>
                  <code>
                    {item.agent}.{item.action}
                    {item.attempt ? ` (attempt ${item.attempt})` : ""}
                  </code>{" "}
                  — <small className="muted">{JSON.stringify(item.result)}</small>
                </li>
              ))}
            </ul>
          </div>
        )}

        {nodes.length > 0 && (
          <div style={{ height: 320, borderTop: "1px solid var(--line)" }}>
            <ReactFlow nodes={nodes} edges={edges} fitView>
              <Background />
              <Controls />
            </ReactFlow>
          </div>
        )}
      </section>

      {definition && (
        <section className="card">
          <div className="section-head">
            <div>
              <h2>2. Dynamic Form &amp; Execute ({definition.title})</h2>
              <p>Deterministic engine execution with Supabase persistence.</p>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                className="button button-white"
                onClick={() => autoFill(false)}
              >
                Auto-Fill (Auto-Approve)
              </button>
              <button
                type="button"
                className="button button-white"
                onClick={() => autoFill(true)}
              >
                Auto-Fill (Needs Approval)
              </button>
            </div>
          </div>

          <form className="view-body fields" onSubmit={handleExecute}>
            {definition.fields.map((field) => (
              <label key={field.id}>
                {field.label}
                <input
                  type={field.type === "number" ? "number" : "text"}
                  required={field.required}
                  value={formValues[field.id] ?? ""}
                  onChange={(event) =>
                    setFormValues((prev) => ({
                      ...prev,
                      [field.id]: event.target.value,
                    }))
                  }
                />
              </label>
            ))}
            <button
              type="submit"
              className="button button-primary"
              disabled={busy || !savedWorkflowId}
            >
              <Play size={15} /> Execute Workflow
            </button>
          </form>
        </section>
      )}

      <div className="sim-grid">
        <section className="card">
          <div className="section-head">
            <div>
              <h2>3. Approver Inbox ({pendingRuns.length} pending)</h2>
              <p>Human-in-the-loop decisions via /api/resume.</p>
            </div>
          </div>
          <div className="view-body fields">
            <label>
              Approver note (optional)
              <input
                type="text"
                value={approverComment}
                onChange={(event) => setApproverComment(event.target.value)}
                placeholder="Reason for approval or rejection"
              />
            </label>
            {pendingRuns.length === 0 ? (
              <p className="muted">No runs waiting for approval.</p>
            ) : (
              pendingRuns.map((run) => (
                <div
                  key={run.id}
                  style={{
                    border: "1px solid var(--line)",
                    borderRadius: "8px",
                    padding: "10px",
                    display: "grid",
                    gap: "8px",
                  }}
                >
                  <div>
                    <strong>Run {run.id.slice(0, 8)}</strong>{" "}
                    <small className="muted">Step: {run.current_step}</small>
                    <pre style={{ fontSize: "11px", marginTop: "4px" }}>
                      {JSON.stringify(run.data)}
                    </pre>
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      className="button button-primary"
                      disabled={busy}
                      onClick={() => handleResume(run, "approve")}
                    >
                      <Check size={14} /> Approve
                    </button>
                    <button
                      type="button"
                      className="button button-danger"
                      disabled={busy}
                      onClick={() => handleResume(run, "reject")}
                    >
                      <X size={14} /> Reject
                    </button>
                    <button
                      type="button"
                      className="button button-white"
                      onClick={() => loadRunDetail(run.id)}
                    >
                      Audit
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="card">
          <div className="section-head">
            <div>
              <h2>4. Audit Log &amp; AI Confirmation</h2>
              <p>
                {selectedRunId
                  ? `Run ${selectedRunId.slice(0, 8)}`
                  : "Execute or select a run to inspect."}
              </p>
            </div>
          </div>
          <div className="view-body fields">
            {finalMessage && (
              <div className="detail-note">
                <strong>AI-Drafted Confirmation:</strong>
                <p style={{ marginTop: "4px" }}>{finalMessage}</p>
              </div>
            )}
            {auditLogs.length === 0 ? (
              <p className="muted">No audit events loaded.</p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: "18px" }}>
                {auditLogs.map((log) => (
                  <li key={log.id}>
                    <code>{log.event}</code>{" "}
                    <small className="muted">
                      ({new Date(log.created_at).toLocaleTimeString()})
                    </small>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
