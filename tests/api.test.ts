import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Workflow } from "../lib/schema";
import { simulateWorkflow, validateSubmissionData } from "../lib/submissions";

const mockGetUser = vi.fn();
const mockGetSupabaseServerClient = vi.fn();

function mockSupabase(client: Record<string, unknown>) {
  mockGetSupabaseServerClient.mockReturnValue({
    auth: { getUser: mockGetUser },
    ...client,
  });
}

vi.mock("server-only", () => ({}));
vi.mock("../lib/supabase/server", () => ({
  getSupabaseServerClient: () => mockGetSupabaseServerClient(),
}));

import { POST as simulatePost } from "../app/api/simulate/route";
import { POST as decidePost } from "../app/api/submissions/[id]/decide/route";
import { GET as submissionGet } from "../app/api/submissions/[id]/route";
import {
  GET as submissionsGet,
  POST as submissionsPost,
} from "../app/api/submissions/route";
import { GET as workflowGet } from "../app/api/workflows/[id]/route";
import {
  GET as workflowsGet,
  POST as workflowsPost,
} from "../app/api/workflows/route";

const WORKFLOW_ID = "11111111-1111-4111-8111-111111111111";
const SUBMISSION_ID = "22222222-2222-4222-8222-222222222222";

const twoStageWorkflow: Workflow = {
  title: "Purchase Request",
  fields: [
    { id: "amount", label: "Amount", type: "number", required: true },
    { id: "reason", label: "Reason", type: "text", required: true },
    { id: "notes", label: "Notes", type: "text", required: false },
  ],
  steps: [
    {
      type: "condition",
      id: "check-amount",
      if: { field: "amount", op: ">", value: 100 },
      then: "manager-approval",
      else: "auto-approved",
    },
    {
      type: "approval",
      id: "manager-approval",
      role: "manager",
      onApprove: "finance-approval",
      onReject: "finance-approval",
    },
    {
      type: "approval",
      id: "finance-approval",
      role: "finance",
      onApprove: "final-msg",
      onReject: "final-msg",
    },
    {
      type: "message",
      id: "auto-approved",
      intent: "auto_approved",
    },
    {
      type: "message",
      id: "final-msg",
      intent: "final_outcome",
    },
  ],
};

function makeJsonRequest(
  url: string,
  method: string,
  body?: unknown,
  token: string | null = "ent-token"
): Request {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return new Request(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function makeGetRequest(url: string, token: string | null = "ent-token"): Request {
  return new Request(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

async function readJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

describe("validateSubmissionData", () => {
  it("rejects empty or whitespace-only strings for required text fields", () => {
    const emptyRes = validateSubmissionData(twoStageWorkflow.fields, {
      amount: 200,
      reason: "   ",
    });
    expect(emptyRes.valid).toBe(false);
    expect(emptyRes.errors).toContain('Field "reason" is required');
  });

  it("rejects unknown keys and mismatched field types", () => {
    const res = validateSubmissionData(twoStageWorkflow.fields, {
      amount: "200",
      reason: "Laptop",
      extra: true,
    });
    expect(res.valid).toBe(false);
    expect(res.errors).toContain('Unknown field "extra"');
    expect(res.errors).toContain('Field "amount" must be a finite number');
  });
});

describe("simulateWorkflow", () => {
  it("stops at an approval step as pending when no decision is provided", () => {
    const result = simulateWorkflow(
      twoStageWorkflow,
      { amount: 500, reason: "Hardware" },
      {}
    );
    expect(result.status).toBe("pending");
    expect(result.currentStep).toBe("manager-approval");
  });

  it("remembers a rejection even if a later approval step approves", () => {
    const result = simulateWorkflow(
      twoStageWorkflow,
      { amount: 500, reason: "Hardware" },
      {
        "manager-approval": "reject",
        "finance-approval": "approve",
      }
    );
    expect(result.status).toBe("rejected");
    expect(result.hasRejection).toBe(true);
    expect(result.currentStep).toBeNull();
  });

  it("returns approved when reaching the end with no rejections", () => {
    const result = simulateWorkflow(
      twoStageWorkflow,
      { amount: 500, reason: "Hardware" },
      {
        "manager-approval": "approve",
        "finance-approval": "approve",
      }
    );
    expect(result.status).toBe("approved");
    expect(result.hasRejection).toBe(false);
  });
});

describe("API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it("POST /api/workflows validates and saves valid workflows", async () => {
    const insertSingle = vi.fn().mockResolvedValue({
      data: { id: WORKFLOW_ID, definition: twoStageWorkflow },
      error: null,
    });
    mockSupabase({
      from: vi.fn(() => ({
        insert: vi.fn(() => ({
          select: vi.fn(() => ({ single: insertSingle })),
        })),
      })),
    });

    const res = await workflowsPost(
      makeJsonRequest("http://localhost/api/workflows", "POST", twoStageWorkflow)
    );
    expect(res.status).toBe(201);
    const json = await readJson(res);
    expect(json.id).toBe(WORKFLOW_ID);
  });

  it("POST /api/workflows returns 400 on invalid workflow graph", async () => {
    const badWf: Workflow = {
      title: "Bad",
      fields: [],
      steps: [
        {
          type: "condition",
          id: "start",
          if: { field: "missing", op: "==", value: "x" },
          then: "done",
          else: "done",
        },
        { type: "message", id: "done", intent: "ok" },
      ],
    };

    const res = await workflowsPost(
      makeJsonRequest("http://localhost/api/workflows", "POST", badWf)
    );
    expect(res.status).toBe(400);
  });

  it("GET /api/workflows/[id] returns 404 when not found", async () => {
    mockSupabase({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
      })),
    });

    const res = await workflowGet(
      makeGetRequest(`http://localhost/api/workflows/${WORKFLOW_ID}`),
      { params: Promise.resolve({ id: WORKFLOW_ID }) }
    );
    expect(res.status).toBe(404);
  });

  it("POST /api/submissions validates fields, runs engine, saves, and survives audit log failure", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const savedSubmission = {
      id: SUBMISSION_ID,
      workflow_id: WORKFLOW_ID,
      data: { amount: 500, reason: "Hardware" },
      current_step: "manager-approval",
      status: "pending",
      has_rejection: false,
    };

    mockSupabase({
      from: vi.fn((table: string) => {
        if (table === "workflows") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: WORKFLOW_ID, definition: twoStageWorkflow },
                  error: null,
                }),
              })),
            })),
          };
        }
        if (table === "submissions") {
          return {
            insert: vi.fn(() => ({
              select: vi.fn(() => ({
                single: vi
                  .fn()
                  .mockResolvedValue({ data: savedSubmission, error: null }),
              })),
            })),
          };
        }
        if (table === "audit_logs") {
          return {
            insert: vi.fn().mockResolvedValue({
              error: { message: "audit table unavailable" },
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const res = await submissionsPost(
      makeJsonRequest("http://localhost/api/submissions", "POST", {
        workflowId: WORKFLOW_ID,
        data: { amount: 500, reason: "Hardware" },
      })
    );

    expect(res.status).toBe(201);
    const json = await readJson(res);
    expect(json.status).toBe("pending");
    expect(json.current_step).toBe("manager-approval");
    expect(consoleErrorSpy).toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  it("GET /api/submissions returns 400 on invalid status filter and 500 without details on DB error", async () => {
    const badFilterRes = await submissionsGet(
      makeGetRequest("http://localhost/api/submissions?status=bogus")
    );
    expect(badFilterRes.status).toBe(400);

    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mockSupabase({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => ({
            eq: vi.fn().mockResolvedValue({
              data: null,
              error: { message: "secret postgres connection string" },
            }),
          })),
        })),
      })),
    });

    const dbErrRes = await submissionsGet(
      makeGetRequest("http://localhost/api/submissions?status=pending")
    );
    expect(dbErrRes.status).toBe(500);
    const errJson = await dbErrRes.json();
    expect(errJson).toEqual({ error: "Internal server error" });

    consoleErrorSpy.mockRestore();
  });

  it("GET /api/submissions/[id] returns submission with audit logs", async () => {
    mockSupabase({
      from: vi.fn((table: string) => {
        if (table === "submissions") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: SUBMISSION_ID, status: "pending" },
                  error: null,
                }),
              })),
            })),
          };
        }
        if (table === "audit_logs") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                order: vi.fn().mockResolvedValue({
                  data: [{ id: "log-1", event: "submitted" }],
                  error: null,
                }),
              })),
            })),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const res = await submissionGet(
      makeGetRequest(`http://localhost/api/submissions/${SUBMISSION_ID}`),
      { params: Promise.resolve({ id: SUBMISSION_ID }) }
    );
    expect(res.status).toBe(200);
    const json = await readJson<{ audit_logs: unknown[] }>(res);
    expect(json.audit_logs).toHaveLength(1);
  });

  it("POST /api/submissions/[id]/decide returns 409 when not pending or stepId mismatches", async () => {
    mockSupabase({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                id: SUBMISSION_ID,
                workflow_id: WORKFLOW_ID,
                status: "pending",
                current_step: "manager-approval",
                has_rejection: false,
              },
              error: null,
            }),
          })),
        })),
      })),
    });

    const mismatchRes = await decidePost(
      makeJsonRequest(
        `http://localhost/api/submissions/${SUBMISSION_ID}/decide`,
        "POST",
        { decision: "approve", stepId: "finance-approval" }
      ),
      { params: Promise.resolve({ id: SUBMISSION_ID }) }
    );
    expect(mismatchRes.status).toBe(409);
  });

  it("POST /api/submissions/[id]/decide remembers prior rejection when later approval approves, even if audit log insert fails", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    let updatedPayload: Record<string, unknown> | null = null;
    const auditInsertMock = vi.fn().mockResolvedValue({
      error: { message: "audit insert failed" },
    });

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
                    data: { amount: 500, reason: "Hardware" },
                    status: "pending",
                    current_step: "finance-approval",
                    has_rejection: true,
                  },
                  error: null,
                }),
              })),
            })),
            update: vi.fn((payload: Record<string, unknown>) => {
              updatedPayload = payload;
              return {
                eq: vi.fn(() => ({
                  eq: vi.fn(() => ({
                    eq: vi.fn(() => ({
                      select: vi.fn(() => ({
                        maybeSingle: vi.fn().mockResolvedValue({
                          data: {
                            id: SUBMISSION_ID,
                            ...payload,
                          },
                          error: null,
                        }),
                      })),
                    })),
                  })),
                })),
              };
            }),
          };
        }
        if (table === "workflows") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: WORKFLOW_ID, definition: twoStageWorkflow },
                  error: null,
                }),
              })),
            })),
          };
        }
        if (table === "audit_logs") {
          return { insert: auditInsertMock };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const res = await decidePost(
      makeJsonRequest(
        `http://localhost/api/submissions/${SUBMISSION_ID}/decide`,
        "POST",
        { decision: "approve", stepId: "finance-approval" }
      ),
      { params: Promise.resolve({ id: SUBMISSION_ID }) }
    );

    expect(res.status).toBe(200);
    expect(updatedPayload).toEqual({
      current_step: null,
      status: "rejected",
      has_rejection: true,
    });
    expect(auditInsertMock).toHaveBeenCalledWith([
      { submission_id: SUBMISSION_ID, event: "decision:approve:finance-approval" },
      { submission_id: SUBMISSION_ID, event: "status:rejected" },
    ]);
    expect(consoleErrorSpy).toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  it("POST /api/simulate returns path without saving to DB", async () => {
    const res = await simulatePost(
      makeJsonRequest("http://localhost/api/simulate", "POST", {
        definition: twoStageWorkflow,
        data: { amount: 500, reason: "Hardware" },
        decisions: {
          "manager-approval": "reject",
          "finance-approval": "approve",
        },
      })
    );

    expect(res.status).toBe(200);
    const json = await readJson(res);
    expect(json.status).toBe("rejected");
    expect(json.path).toEqual([
      { stepId: "check-amount", type: "condition", branch: "then" },
      { stepId: "manager-approval", type: "approval", decision: "reject" },
      { stepId: "finance-approval", type: "approval", decision: "approve" },
      { stepId: "final-msg", type: "message" },
    ]);
  });

  it("GET /api/workflows lists workflows and hides internal DB errors", async () => {
    mockSupabase({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn().mockResolvedValue({
            data: [{ id: WORKFLOW_ID, definition: twoStageWorkflow }],
            error: null,
          }),
        })),
      })),
    });

    const okRes = await workflowsGet(
      makeGetRequest("http://localhost/api/workflows")
    );
    expect(okRes.status).toBe(200);
    const list = await readJson<unknown[]>(okRes);
    expect(list).toHaveLength(1);

    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mockSupabase({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn().mockResolvedValue({
            data: null,
            error: { message: "internal db failure" },
          }),
        })),
      })),
    });

    const errRes = await workflowsGet(
      makeGetRequest("http://localhost/api/workflows")
    );
    expect(errRes.status).toBe(500);
    expect(await readJson(errRes)).toEqual({ error: "Internal server error" });

    consoleErrorSpy.mockRestore();
  });

  it("POST /api/submissions sets submitted_by from verified user and GET /api/submissions filters by submitted_by", async () => {
    let insertedSubmission: Record<string, unknown> | null = null;

    mockSupabase({
      from: vi.fn((table: string) => {
        if (table === "workflows") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: WORKFLOW_ID, definition: twoStageWorkflow },
                  error: null,
                }),
              })),
            })),
          };
        }
        if (table === "submissions") {
          return {
            insert: vi.fn((payload: Record<string, unknown>) => {
              insertedSubmission = payload;
              return {
                select: vi.fn(() => ({
                  single: vi.fn().mockResolvedValue({
                    data: { id: SUBMISSION_ID, ...payload },
                    error: null,
                  }),
                })),
              };
            }),
          };
        }
        if (table === "audit_logs") {
          return {
            insert: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const postRes = await submissionsPost(
      makeJsonRequest("http://localhost/api/submissions", "POST", {
        workflowId: WORKFLOW_ID,
        data: { amount: 500, reason: "Hardware" },
        submittedBy: "spoofed@evil.test",
      })
    );
    expect(postRes.status).toBe(201);
    expect(insertedSubmission).toMatchObject({
      submitted_by: "admin@northstar.local",
    });

    const badSubmittedByRes = await submissionsGet(
      makeGetRequest("http://localhost/api/submissions?submitted_by=%20%20")
    );
    expect(badSubmittedByRes.status).toBe(400);

    const eqCalls: Array<[string, unknown]> = [];
    const queryChain = {
      eq: vi.fn((col: string, val: unknown) => {
        eqCalls.push([col, val]);
        return queryChain;
      }),
      then: (resolve: (val: unknown) => void) =>
        Promise.resolve({
          data: [{ id: SUBMISSION_ID, submitted_by: "alex@northstar.test" }],
          error: null,
        }).then(resolve),
    };

    mockSupabase({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => queryChain),
        })),
      })),
    });

    const getRes = await submissionsGet(
      makeGetRequest(
        "http://localhost/api/submissions?status=pending&submitted_by=alex@northstar.test"
      )
    );
    expect(getRes.status).toBe(200);
    expect(eqCalls).toEqual([
      ["status", "pending"],
      ["submitted_by", "alex@northstar.test"],
    ]);
  });

  it("returns 401 when missing or invalid Bearer token", async () => {
    const noTokenRes = await workflowsGet(
      makeGetRequest("http://localhost/api/workflows", null)
    );
    expect(noTokenRes.status).toBe(401);

    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "invalid jwt" },
    });
    const badTokenRes = await submissionsGet(
      makeGetRequest("http://localhost/api/submissions", "bad-token")
    );
    expect(badTokenRes.status).toBe(401);
  });

  it("enforces 403 for personal users on enterprise routes and isolates personal submissions", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "personal-1",
          email: "person@northstar.local",
          app_metadata: { role: "personal" },
        },
      },
      error: null,
    });

    expect(
      (
        await workflowsPost(
          makeJsonRequest(
            "http://localhost/api/workflows",
            "POST",
            twoStageWorkflow,
            "personal-token"
          )
        )
      ).status
    ).toBe(403);

    expect(
      (
        await simulatePost(
          makeJsonRequest(
            "http://localhost/api/simulate",
            "POST",
            {
              definition: twoStageWorkflow,
              data: { amount: 500, reason: "Hardware" },
              decisions: {},
            },
            "personal-token"
          )
        )
      ).status
    ).toBe(403);

    expect(
      (
        await decidePost(
          makeJsonRequest(
            `http://localhost/api/submissions/${SUBMISSION_ID}/decide`,
            "POST",
            { decision: "approve", stepId: "manager-approval" },
            "personal-token"
          ),
          { params: Promise.resolve({ id: SUBMISSION_ID }) }
        )
      ).status
    ).toBe(403);

    mockSupabase({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                id: SUBMISSION_ID,
                submitted_by: "other@northstar.local",
                status: "pending",
              },
              error: null,
            }),
          })),
        })),
      })),
    });

    const otherSubRes = await submissionGet(
      makeGetRequest(
        `http://localhost/api/submissions/${SUBMISSION_ID}`,
        "personal-token"
      ),
      { params: Promise.resolve({ id: SUBMISSION_ID }) }
    );
    expect(otherSubRes.status).toBe(403);

    const eqCalls: Array<[string, unknown]> = [];
    const queryChain = {
      eq: vi.fn((col: string, val: unknown) => {
        eqCalls.push([col, val]);
        return queryChain;
      }),
      then: (resolve: (val: unknown) => void) =>
        Promise.resolve({ data: [], error: null }).then(resolve),
    };
    mockSupabase({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(() => queryChain),
        })),
      })),
    });

    const listRes = await submissionsGet(
      makeGetRequest("http://localhost/api/submissions", "personal-token")
    );
    expect(listRes.status).toBe(200);
    expect(eqCalls).toEqual([["submitted_by", "person@northstar.local"]]);
  });
});
