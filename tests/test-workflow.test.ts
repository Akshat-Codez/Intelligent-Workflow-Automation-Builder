import { describe, expect, it, vi } from "vitest";
import type { Workflow } from "../lib/schema";
import { MAX_TEST_CASES, testWorkflow } from "../lib/test-workflow";

const mockGetUser = vi.fn();
const mockGetSupabaseServerClient = vi.fn(() => ({
  auth: { getUser: mockGetUser },
}));

vi.mock("server-only", () => ({}));
vi.mock("../lib/supabase/server", () => ({
  getSupabaseServerClient: () => mockGetSupabaseServerClient(),
}));

import { POST as testWorkflowPost } from "../app/api/test-workflow/route";

const leaveLikeWorkflow: Workflow = {
  title: "Time Off Request",
  fields: [
    { id: "days", label: "Days", type: "number", required: true },
    { id: "reason", label: "Reason", type: "text", required: true },
  ],
  steps: [
    {
      type: "condition",
      id: "check-days",
      if: { field: "days", op: ">", value: 5 },
      then: "manager-approval",
      else: "auto-approved",
    },
    {
      type: "approval",
      id: "manager-approval",
      role: "manager",
      onApprove: "approved-msg",
      onReject: "rejected-msg",
    },
    { type: "message", id: "auto-approved", intent: "auto_approved" },
    { type: "message", id: "approved-msg", intent: "approved" },
    { type: "message", id: "rejected-msg", intent: "rejected" },
  ],
};

describe("testWorkflow", () => {
  it("generates boundary values around condition thresholds and runs approve/reject combinations", () => {
    const result = testWorkflow(leaveLikeWorkflow);

    // days candidates: 4, 5, 6; reason default: "sample"; approval combinations: approve, reject -> 3 * 2 = 6 cases
    expect(result.capped).toBe(false);
    expect(result.cases).toHaveLength(6);
    expect(result.unreachedSteps).toEqual([]);

    const dayValues = new Set(result.cases.map((c) => c.inputs.days));
    expect(dayValues).toEqual(new Set([4, 5, 6]));

    // Boundary 5 takes else -> auto-approved
    const boundaryCase = result.cases.find((c) => c.inputs.days === 5);
    expect(boundaryCase?.status).toBe("approved");
    expect(boundaryCase?.path.map((p) => p.stepId)).toEqual([
      "check-days",
      "auto-approved",
    ]);

    // 6 with approve -> approved-msg (approved); 6 with reject -> rejected-msg (rejected)
    const aboveApprove = result.cases.find(
      (c) => c.inputs.days === 6 && c.decisions["manager-approval"] === "approve"
    );
    const aboveReject = result.cases.find(
      (c) => c.inputs.days === 6 && c.decisions["manager-approval"] === "reject"
    );
    expect(aboveApprove?.status).toBe("approved");
    expect(aboveReject?.status).toBe("rejected");
  });

  it("reports steps never reached across executed cases", () => {
    const wfWithUnreached: Workflow = {
      title: "Contradictory Thresholds",
      fields: [{ id: "score", label: "Score", type: "number", required: true }],
      steps: [
        {
          type: "condition",
          id: "c1",
          if: { field: "score", op: ">", value: 10 },
          then: "c2",
          else: "low-msg",
        },
        {
          type: "condition",
          id: "c2",
          if: { field: "score", op: "<", value: 5 },
          then: "impossible-msg",
          else: "high-msg",
        },
        { type: "message", id: "low-msg", intent: "low" },
        { type: "message", id: "high-msg", intent: "high" },
        { type: "message", id: "impossible-msg", intent: "impossible" },
      ],
    };

    const result = testWorkflow(wfWithUnreached);
    expect(result.unreachedSteps).toEqual(["impossible-msg"]);
  });

  it("caps the number of cases and sets capped: true", () => {
    const result = testWorkflow(leaveLikeWorkflow, { maxCases: 2 });
    expect(result.cases).toHaveLength(2);
    expect(result.capped).toBe(true);
    expect(MAX_TEST_CASES).toBe(64);
  });
});

describe("POST /api/test-workflow", () => {
  it("returns 401 without Bearer token and 403 for non-enterprise role", async () => {
    const noAuthRes = await testWorkflowPost(
      new Request("http://localhost/api/test-workflow", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(leaveLikeWorkflow),
      })
    );
    expect(noAuthRes.status).toBe(401);

    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "user-1",
          email: "person@northstar.local",
          app_metadata: { role: "personal" },
        },
      },
      error: null,
    });

    const forbiddenRes = await testWorkflowPost(
      new Request("http://localhost/api/test-workflow", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer personal-token",
        },
        body: JSON.stringify(leaveLikeWorkflow),
      })
    );
    expect(forbiddenRes.status).toBe(403);
  });

  it("returns 200 with test results for enterprise user and saves nothing to DB tables", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "ent-1",
          email: "admin@northstar.local",
          app_metadata: { role: "enterprise" },
        },
      },
      error: null,
    });

    const res = await testWorkflowPost(
      new Request("http://localhost/api/test-workflow", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer ent-token",
        },
        body: JSON.stringify(leaveLikeWorkflow),
      })
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      cases: unknown[];
      capped: boolean;
      unreachedSteps: string[];
    };
    expect(json.cases).toHaveLength(6);
    expect(json.capped).toBe(false);
    expect(json.unreachedSteps).toEqual([]);
  });

  it("returns 400 on invalid workflow definition", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "ent-1",
          email: "admin@northstar.local",
          app_metadata: { role: "enterprise" },
        },
      },
      error: null,
    });

    const res = await testWorkflowPost(
      new Request("http://localhost/api/test-workflow", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer ent-token",
        },
        body: JSON.stringify({
          title: "Invalid",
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
        }),
      })
    );

    expect(res.status).toBe(400);
  });
});
