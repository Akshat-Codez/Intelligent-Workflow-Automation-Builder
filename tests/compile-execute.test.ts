import { beforeEach, describe, expect, it, vi } from "vitest";
import { extractJsonFromText } from "../lib/ai";
import { workflowToReactFlow } from "../lib/graph";
import type { Workflow } from "../lib/schema";

const mockGetUser = vi.fn();
const mockGetSupabaseServerClient = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("../lib/supabase/server", () => ({
  getSupabaseServerClient: () => mockGetSupabaseServerClient(),
}));

import { POST as compilePost } from "../app/api/compile/route";
import { POST as executePost } from "../app/api/execute/route";
import { POST as resumePost } from "../app/api/resume/route";
import { GET as runsGet } from "../app/api/runs/route";

const WORKFLOW_ID = "11111111-1111-4111-8111-111111111111";
const SUBMISSION_ID = "22222222-2222-4222-8222-222222222222";

const expenseWorkflow: Workflow = {
  title: "Expense Approval Workflow",
  fields: [
    { id: "amount", label: "Amount ($)", type: "number", required: true },
    { id: "reason", label: "Reason", type: "text", required: true },
  ],
  steps: [
    {
      type: "condition",
      id: "check-threshold",
      if: { field: "amount", op: ">", value: 200 },
      then: "manager-approval",
      else: "auto-approved-msg",
    },
    {
      type: "approval",
      id: "manager-approval",
      role: "manager",
      onApprove: "approved-msg",
      onReject: "rejected-msg",
    },
    { type: "message", id: "auto-approved-msg", intent: "notify_auto_approved" },
    { type: "message", id: "approved-msg", intent: "notify_approved" },
    { type: "message", id: "rejected-msg", intent: "notify_rejected" },
  ],
};

function mockSupabase(client: Record<string, unknown>) {
  mockGetSupabaseServerClient.mockReturnValue({
    auth: { getUser: mockGetUser },
    ...client,
  });
}

describe("workflowToReactFlow", () => {
  it("converts a validated workflow into React Flow nodes and edges", () => {
    const graph = workflowToReactFlow(expenseWorkflow);
    expect(graph.nodes.map((n) => n.id)).toEqual([
      "trigger",
      "check-threshold",
      "manager-approval",
      "auto-approved-msg",
      "approved-msg",
      "rejected-msg",
    ]);
    expect(graph.edges.some((e) => e.source === "trigger" && e.target === "check-threshold")).toBe(true);
    expect(graph.edges.some((e) => e.source === "check-threshold" && e.label === "true")).toBe(true);
  });
});

describe("/api/compile, /api/execute, /api/resume, /api/runs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_BASE_URL;
    delete process.env.OPENAI_MODEL;
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "ent-1",
          email: "admin@northstar.local",
          app_metadata: { role: "enterprise" },
        },
      },
      error: null,
    });
    mockSupabase({});
  });

  it("POST /api/compile enforces 401/403 and returns definition + React Flow graph in fallback mode", async () => {
    const noAuth = await compilePost(
      new Request("http://localhost/api/compile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: "Approve travel expenses above $200" }),
      })
    );
    expect(noAuth.status).toBe(401);

    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "p-1",
          email: "person@northstar.local",
          app_metadata: { role: "personal" },
        },
      },
      error: null,
    });
    const forbiddenRes = await compilePost(
      new Request("http://localhost/api/compile", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer p-token",
        },
        body: JSON.stringify({ prompt: "Approve travel expenses above $200" }),
      })
    );
    expect(forbiddenRes.status).toBe(403);

    const traceInsert = vi.fn().mockResolvedValue({ error: null });
    mockSupabase({
      from: vi.fn((table: string) => {
        if (table === "agent_traces") {
          return { insert: traceInsert };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    // Missing rejection/else rule -> Planner asks questions instead of guessing
    const missingRuleRes = await compilePost(
      new Request("http://localhost/api/compile", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer ent-token",
        },
        body: JSON.stringify({
          prompt: "Approve expenses above $200 with manager approval",
        }),
      })
    );
    expect(missingRuleRes.status).toBe(200);
    const missingJson = (await missingRuleRes.json()) as {
      status: string;
      mode: string;
      questions: string[];
      trace: Array<{ agent: string; action: string }>;
    };
    expect(missingJson.status).toBe("needs_clarification");
    expect(missingJson.mode).toBe("fallback");
    expect(missingJson.questions.length).toBeGreaterThan(0);
    expect(missingJson.trace).toEqual([
      expect.objectContaining({ agent: "planner", action: "check_rules" }),
    ]);

    // Complete prompt in fallback mode -> compiled + planner/builder/tester traces saved
    const okRes = await compilePost(
      new Request("http://localhost/api/compile", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer ent-token",
        },
        body: JSON.stringify({
          prompt:
            "If travel expense is above $200 require manager approval, otherwise auto-approve",
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const json = (await okRes.json()) as {
      status: string;
      definition: Workflow;
      graph: { nodes: unknown[]; edges: unknown[] };
      mode: string;
      trace: Array<{ agent: string; action: string }>;
    };
    expect(json.status).toBe("compiled");
    expect(json.mode).toBe("fallback");
    expect(json.graph.nodes.length).toBeGreaterThan(1);
    expect(json.graph.edges.length).toBeGreaterThan(1);
    expect(json.trace.map((t) => `${t.agent}:${t.action}`)).toEqual([
      "planner:check_rules",
      "builder:generate_workflow",
      "tester:validate_and_test",
    ]);
    expect(traceInsert).toHaveBeenCalled();
  });

  it("POST /api/compile runs mocked OpenAI fix loop (fixes on attempt 2) and caps at 3 attempts", async () => {
    process.env.OPENAI_API_KEY = "test-openai-key";
    const traceInsert = vi.fn().mockResolvedValue({ error: null });
    mockSupabase({
      from: vi.fn((table: string) => {
        if (table === "agent_traces") {
          return { insert: traceInsert };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const invalidMissingTarget = {
      ...expenseWorkflow,
      steps: [
        {
          type: "condition",
          id: "check-threshold",
          if: { field: "amount", op: ">", value: 200 },
          then: "non-existent-step",
          else: "auto-approved-msg",
        },
        { type: "message", id: "auto-approved-msg", intent: "ok" },
      ],
    };

    const fetchMock = vi
      .fn()
      // Planner: complete
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ complete: true, questions: [] }) } }] }), { status: 200 })
      )
      // Builder attempt 1: invalid target
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(invalidMissingTarget) } }] }), { status: 200 })
      )
      // Builder attempt 2: fixed valid workflow
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(expenseWorkflow) } }] }), { status: 200 })
      );

    vi.stubGlobal("fetch", fetchMock);

    try {
      const fixedRes = await compilePost(
        new Request("http://localhost/api/compile", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            Authorization: "Bearer ent-token",
          },
          body: JSON.stringify({
            prompt: "If expense > 200 require manager approval else auto-approve",
          }),
        })
      );
      expect(fixedRes.status).toBe(200);
      const fixedJson = (await fixedRes.json()) as {
        status: string;
        mode: string;
        attempts: number;
        trace: Array<{ agent: string; action: string; attempt?: number }>;
      };
      expect(fixedJson.status).toBe("compiled");
      expect(fixedJson.mode).toBe("openai");
      expect(fixedJson.attempts).toBe(2);
      expect(fixedJson.trace.map((t) => t.action)).toEqual([
        "check_rules",
        "generate_workflow",
        "validate_and_test",
        "fix_workflow",
        "validate_and_test",
      ]);

      // Now test max 3 attempts cap
      fetchMock.mockReset();
      fetchMock
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ complete: true, questions: [] }) } }] }), { status: 200 })
        )
        .mockImplementation(() =>
          Promise.resolve(
            new Response(
              JSON.stringify({ choices: [{ message: { content: JSON.stringify(invalidMissingTarget) } }] }),
              { status: 200 }
            )
          )
        );

      const failedRes = await compilePost(
        new Request("http://localhost/api/compile", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            Authorization: "Bearer ent-token",
          },
          body: JSON.stringify({
            prompt: "If expense > 200 require manager approval else auto-approve",
          }),
        })
      );
      expect(failedRes.status).toBe(200);
      const failedJson = (await failedRes.json()) as {
        status: string;
        attempts: number;
        errors: string[];
      };
      expect(failedJson.status).toBe("failed");
      expect(failedJson.attempts).toBe(3);
      expect(failedJson.errors.length).toBeGreaterThan(0);
    } finally {
      vi.unstubAllGlobals();
      delete process.env.OPENAI_API_KEY;
      delete process.env.OPENAI_BASE_URL;
      delete process.env.OPENAI_MODEL;
    }
  });

  it("logs provider 503 safely and falls back cleanly with mode=fallback", async () => {
    process.env.OPENAI_API_KEY = "super-secret-key-do-not-log";
    process.env.OPENAI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
    process.env.OPENAI_MODEL = "gemini-4-hydrogen";

    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    mockSupabase({
      from: vi.fn((table: string) => {
        if (table === "agent_traces") {
          return { insert: vi.fn().mockResolvedValue({ error: null }) };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: { code: 503, message: "High demand" } }),
          { status: 503 }
        )
      )
    );

    try {
      const res = await compilePost(
        new Request("http://localhost/api/compile", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            Authorization: "Bearer ent-token",
          },
          body: JSON.stringify({
            prompt:
              "If travel expense amount is above $200, require manager approval; on reject send notice; otherwise auto-approve.",
          }),
        })
      );

      expect(res.status).toBe(200);
      const json = (await res.json()) as { status: string; mode: string };
      expect(json.status).toBe("compiled");
      expect(json.mode).toBe("fallback");
      expect(consoleErrorSpy).toHaveBeenCalled();
      const loggedText = consoleErrorSpy.mock.calls.flat().join(" ");
      expect(loggedText).toContain("status=503");
      expect(loggedText).not.toContain("super-secret-key-do-not-log");
    } finally {
      consoleErrorSpy.mockRestore();
      vi.unstubAllGlobals();
      delete process.env.OPENAI_API_KEY;
      delete process.env.OPENAI_BASE_URL;
      delete process.env.OPENAI_MODEL;
    }
  });

  it("extracts JSON wrapped in prose or markdown fences and uses OPENAI_BASE_URL, OPENAI_MODEL, and timeout signal", async () => {
    const wrapped = `Sure! Here is the compiled workflow:\n\`\`\`json\n${JSON.stringify(expenseWorkflow)}\n\`\`\`\nLet me know if you need changes.`;
    expect(extractJsonFromText(wrapped)).toEqual(expenseWorkflow);

    process.env.OPENAI_API_KEY = "test-local-key";
    process.env.OPENAI_BASE_URL = "http://127.0.0.1:3001/v1/";
    process.env.OPENAI_MODEL = "free-llm-local";

    const traceInsert = vi.fn().mockResolvedValue({ error: null });
    mockSupabase({
      from: vi.fn((table: string) => {
        if (table === "agent_traces") {
          return { insert: traceInsert };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const fetchMock = vi
      .fn()
      // Planner: wrapped JSON
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: 'Result:\n```json\n{"complete": true, "questions": []}\n```',
                },
              },
            ],
          }),
          { status: 200 }
        )
      )
      // Builder: rejects response_format with 400, then succeeds on retry without response_format with wrapped JSON
      .mockResolvedValueOnce(new Response("response_format unsupported", { status: 400 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: wrapped } }] }),
          { status: 200 }
        )
      );

    vi.stubGlobal("fetch", fetchMock);

    try {
      const res = await compilePost(
        new Request("http://localhost/api/compile", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            Authorization: "Bearer ent-token",
          },
          body: JSON.stringify({
            prompt: "If expense > 200 require manager approval else auto-approve",
          }),
        })
      );

      expect(res.status).toBe(200);
      const json = (await res.json()) as { status: string; mode: string };
      expect(json.status).toBe("compiled");
      expect(json.mode).toBe("openai");

      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(fetchMock.mock.calls[0][0]).toBe("http://127.0.0.1:3001/v1/chat/completions");
      const firstInit = fetchMock.mock.calls[0][1] as RequestInit;
      expect(firstInit.signal).toBeInstanceOf(AbortSignal);
      expect(JSON.parse(String(firstInit.body))).toMatchObject({
        model: "free-llm-local",
      });
    } finally {
      vi.unstubAllGlobals();
      delete process.env.OPENAI_API_KEY;
      delete process.env.OPENAI_BASE_URL;
      delete process.env.OPENAI_MODEL;
    }
  });

  it("logs provider 503 safely and falls back cleanly with mode=fallback", async () => {
    process.env.OPENAI_API_KEY = "super-secret-key-do-not-log";
    process.env.OPENAI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
    process.env.OPENAI_MODEL = "gemini-4-hydrogen";

    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    mockSupabase({
      from: vi.fn((table: string) => {
        if (table === "agent_traces") {
          return { insert: vi.fn().mockResolvedValue({ error: null }) };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: { code: 503, message: "High demand" } }),
          { status: 503 }
        )
      )
    );

    try {
      const res = await compilePost(
        new Request("http://localhost/api/compile", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            Authorization: "Bearer ent-token",
          },
          body: JSON.stringify({
            prompt:
              "If travel expense amount is above $200, require manager approval; on reject send notice; otherwise auto-approve.",
          }),
        })
      );

      expect(res.status).toBe(200);
      const json = (await res.json()) as { status: string; mode: string };
      expect(json.status).toBe("compiled");
      expect(json.mode).toBe("fallback");
      expect(consoleErrorSpy).toHaveBeenCalled();
      const loggedText = consoleErrorSpy.mock.calls.flat().join(" ");
      expect(loggedText).toContain("status=503");
      expect(loggedText).not.toContain("super-secret-key-do-not-log");
    } finally {
      consoleErrorSpy.mockRestore();
      vi.unstubAllGlobals();
      delete process.env.OPENAI_API_KEY;
      delete process.env.OPENAI_BASE_URL;
      delete process.env.OPENAI_MODEL;
    }
  });

  it("POST /api/execute returns finalMessage immediately on auto-approve path", async () => {
    mockSupabase({
      from: vi.fn((table: string) => {
        if (table === "workflows") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: WORKFLOW_ID, definition: expenseWorkflow },
                  error: null,
                }),
              })),
            })),
          };
        }
        if (table === "submissions") {
          return {
            insert: vi.fn((payload: Record<string, unknown>) => ({
              select: vi.fn(() => ({
                single: vi.fn().mockResolvedValue({
                  data: { id: SUBMISSION_ID, ...payload },
                  error: null,
                }),
              })),
            })),
          };
        }
        if (table === "audit_logs") {
          return { insert: vi.fn().mockResolvedValue({ error: null }) };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const res = await executePost(
      new Request("http://localhost/api/execute", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer ent-token",
        },
        body: JSON.stringify({
          workflowId: WORKFLOW_ID,
          data: { amount: 150, reason: "Taxi" },
        }),
      })
    );

    expect(res.status).toBe(201);
    const json = (await res.json()) as {
      submission: { status: string };
      finalMessage: string | null;
    };
    expect(json.submission.status).toBe("approved");
    expect(json.finalMessage).toContain("approved");
  });

  it("POST /api/resume resumes pending submission with approverComment and drafts finalMessage", async () => {
    const auditInsert = vi.fn().mockResolvedValue({ error: null });

    mockSupabase({
      from: vi.fn((table: string) => {
        if (table === "submissions") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: SUBMISSION_ID,
                    workflow_id: WORKFLOW_ID,
                    data: { amount: 500, reason: "Flight" },
                    status: "pending",
                    current_step: "manager-approval",
                    has_rejection: false,
                  },
                  error: null,
                }),
              })),
            })),
            update: vi.fn((payload: Record<string, unknown>) => ({
              eq: vi.fn(() => ({
                eq: vi.fn(() => ({
                  eq: vi.fn(() => ({
                    select: vi.fn(() => ({
                      maybeSingle: vi.fn().mockResolvedValue({
                        data: { id: SUBMISSION_ID, ...payload },
                        error: null,
                      }),
                    })),
                  })),
                })),
              })),
            })),
          };
        }
        if (table === "workflows") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: WORKFLOW_ID, definition: expenseWorkflow },
                  error: null,
                }),
              })),
            })),
          };
        }
        if (table === "audit_logs") {
          return { insert: auditInsert };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const res = await resumePost(
      new Request("http://localhost/api/resume", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer ent-token",
        },
        body: JSON.stringify({
          submissionId: SUBMISSION_ID,
          stepId: "manager-approval",
          decision: "approve",
          approverComment: "Approved for client visit",
        }),
      })
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      submission: { status: string };
      finalMessage: string | null;
    };
    expect(json.submission.status).toBe("approved");
    expect(json.finalMessage).toContain("Approved for client visit");
    expect(auditInsert).toHaveBeenCalledWith(
      expect.arrayContaining([
        { submission_id: SUBMISSION_ID, event: "comment:Approved for client visit" },
      ])
    );
  });

  it("GET /api/runs scopes personal users to their own submitted_by", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "p-1",
          email: "person@northstar.local",
          app_metadata: { role: "personal" },
        },
      },
      error: null,
    });

    const eqCalls: Array<[string, unknown]> = [];
    const chain = {
      eq: vi.fn((col: string, val: unknown) => {
        eqCalls.push([col, val]);
        return chain;
      }),
      then: (resolve: (val: unknown) => void) =>
        Promise.resolve({ data: [], error: null }).then(resolve),
    };
    mockSupabase({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => chain),
        })),
      })),
    });

    const res = await runsGet(
      new Request("http://localhost/api/runs", {
        headers: { Authorization: "Bearer p-token" },
      })
    );
    expect(res.status).toBe(200);
    expect(eqCalls).toEqual([["submitted_by", "person@northstar.local"]]);
  });
});
