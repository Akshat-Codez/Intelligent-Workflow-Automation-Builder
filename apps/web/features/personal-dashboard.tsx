"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Building2, ClipboardList, Layers3, LogOut, Send } from "lucide-react";
import { apiFetch } from "../lib/supabase";

interface WorkflowField {
  id: string;
  label: string;
  type: "text" | "number";
  required: boolean;
}

interface WorkflowRow {
  id: string;
  definition: {
    title: string;
    fields: WorkflowField[];
  };
  created_at: string;
}

interface SubmissionRow {
  id: string;
  workflow_id: string;
  data: Record<string, unknown>;
  current_step: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export function PersonalDashboard({
  userEmail,
  accessToken,
  isEnterprise,
  onSwitchToEnterprise,
  onLogout,
}: {
  userEmail: string;
  accessToken: string;
  isEnterprise: boolean;
  onSwitchToEnterprise?: () => void;
  onLogout: () => void;
}) {
  const [workflows, setWorkflows] = useState<WorkflowRow[]>([]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState("");
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [finalMessage, setFinalMessage] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [wfRes, subRes] = await Promise.all([
        apiFetch("/api/workflows", accessToken),
        apiFetch("/api/submissions", accessToken),
      ]);

      if (!wfRes.ok || !subRes.ok) {
        setError("Could not load workflows or your submissions.");
        return;
      }

      const wfList = (await wfRes.json()) as WorkflowRow[];
      const subList = (await subRes.json()) as SubmissionRow[];
      setWorkflows(wfList);
      setSubmissions(subList);
      if (wfList.length > 0 && !selectedWorkflowId) {
        setSelectedWorkflowId(wfList[0].id);
      }
    } catch {
      setError("Network error while loading your personal workspace.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, selectedWorkflowId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedWorkflow =
    workflows.find((w) => w.id === selectedWorkflowId) ?? null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedWorkflow) {
      return;
    }

    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const payloadData: Record<string, unknown> = {};
      for (const field of selectedWorkflow.definition.fields) {
        const raw = formValues[field.id] ?? "";
        if (!raw.trim()) {
          continue;
        }
        payloadData[field.id] =
          field.type === "number" ? Number(raw) : raw.trim();
      }

      const res = await apiFetch("/api/execute", accessToken, {
        method: "POST",
        body: JSON.stringify({
          workflowId: selectedWorkflow.id,
          data: payloadData,
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(errJson.error ?? "Failed to submit request.");
        return;
      }

      const okJson = (await res.json()) as { finalMessage?: string | null };
      setFormValues({});
      setFinalMessage(okJson.finalMessage ?? "");
      setNotice("Request submitted.");
      await loadData();
    } catch {
      setError("Network error while submitting request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <Layers3 size={22} strokeWidth={2.4} />
          </span>
          <span>
            Leave<span className="brand-accent">OS</span>
          </span>
        </div>

        <nav aria-label="Personal workspace">
          <div className="nav-label">PERSONAL PORTAL</div>
          <div className="nav-item" aria-current="page">
            <ClipboardList size={18} strokeWidth={1.8} />
            <span>My requests</span>
          </div>
          {isEnterprise && onSwitchToEnterprise && (
            <button
              type="button"
              className="nav-item"
              onClick={onSwitchToEnterprise}
            >
              <Building2 size={18} strokeWidth={1.8} />
              <span>Switch to Enterprise</span>
            </button>
          )}
        </nav>

        <div className="side-bottom">
          <button type="button" className="nav-item" onClick={onLogout}>
            <LogOut size={18} strokeWidth={1.8} />
            <span>Log out</span>
          </button>
          <div className="profile">
            <span>
              <strong>{userEmail}</strong>
              <small>Personal portal</small>
            </span>
          </div>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Personal</span>
            <strong>My Requests</strong>
          </div>
          <div className="topbar-actions">
            <button type="button" className="button button-white" onClick={onLogout}>
              <LogOut size={15} /> Log out
            </button>
          </div>
        </header>

        <main className="main-content" id="main-content">
          <div className="page-head">
            <div>
              <h1>Personal requests</h1>
              <p>Submit new requests and track only your own submissions.</p>
            </div>
          </div>

          {error && (
            <p className="warning-banner" role="alert">
              {error}
            </p>
          )}
          {finalMessage && (
            <div className="detail-note" style={{ marginBottom: "14px" }}>
              <strong>AI-Drafted Confirmation:</strong>
              <p style={{ marginTop: "4px" }}>{finalMessage}</p>
            </div>
          )}

          {loading ? (
            <div className="card loading" role="status">
              Loading your requests…
            </div>
          ) : (
            <div className="sim-grid">
              <section className="card view-card">
                <div className="section-head">
                  <div>
                    <h2>Submit a request</h2>
                    <p>Select a published workflow.</p>
                  </div>
                </div>
                <form className="view-body fields" onSubmit={handleSubmit}>
                  <label>
                    Workflow
                    <select
                      value={selectedWorkflowId}
                      onChange={(event) => {
                        setSelectedWorkflowId(event.target.value);
                        setFormValues({});
                      }}
                    >
                      {workflows.map((wf) => (
                        <option key={wf.id} value={wf.id}>
                          {wf.definition.title}
                        </option>
                      ))}
                    </select>
                  </label>

                  {selectedWorkflow?.definition.fields.map((field) => (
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
                    disabled={submitting || !selectedWorkflow}
                  >
                    <Send size={15} />
                    {submitting ? "Submitting…" : "Submit request"}
                  </button>
                </form>
              </section>

              <section className="card">
                <div className="section-head">
                  <div>
                    <h2>My submissions</h2>
                    <p>Showing requests submitted by {userEmail}.</p>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="request-table">
                    <thead>
                      <tr>
                        <th scope="col">ID</th>
                        <th scope="col">Status</th>
                        <th scope="col">Current step</th>
                      </tr>
                    </thead>
                    <tbody>
                      {submissions.length === 0 ? (
                        <tr>
                          <td colSpan={3}>No submissions yet.</td>
                        </tr>
                      ) : (
                        submissions.map((sub) => (
                          <tr key={sub.id}>
                            <td>{sub.id.slice(0, 8)}</td>
                            <td>
                              <span className={`status ${sub.status}`}>
                                <i />
                                {sub.status}
                              </span>
                            </td>
                            <td>{sub.current_step ?? "Completed"}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
      {notice && (
        <span role="status" className="toast">
          {notice}
        </span>
      )}
    </div>
  );
}
