import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSendMail = vi.fn();
const mockCreateTransport = vi.fn(() => ({ sendMail: mockSendMail }));
const mockGetUser = vi.fn();
const mockGetSupabaseServerClient = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("nodemailer", () => ({
  default: {
    createTransport: () => mockCreateTransport(),
  },
}));
vi.mock("../lib/supabase/server", () => ({
  getSupabaseServerClient: () => mockGetSupabaseServerClient(),
}));
vi.mock("../lib/env", () => ({
  getSmtpEnv: () => ({
    SMTP_HOST: "smtp.example.test",
    SMTP_PORT: 587,
    SMTP_USER: "mailer@example.test",
    SMTP_PASS: "secret",
    SMTP_FROM: "noreply@northstar.local",
    EMAIL_ALLOWLIST: new Set([
      "aarav.sharma@northstar.local",
      "diya.patel@northstar.local",
    ]),
  }),
}));

import { POST as approveMeetingPost } from "../app/api/meetings/[id]/approve/route";
import * as meetingsModule from "../lib/meetings";
import {
  createMeetingDraft,
  selectEmployees,
  type Employee,
} from "../lib/meetings";

const DRAFT_ID = "33333333-3333-4333-8333-333333333333";

const sampleEmployees: Employee[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Aarav Sharma",
    email: "aarav.sharma@northstar.local",
    role: "Backend Engineer",
    department: "Engineering",
    level: "L4",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Diya Patel",
    email: "diya.patel@northstar.local",
    role: "Staff Engineer",
    department: "Engineering",
    level: "L5",
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    name: "External Guest",
    email: "outside@otherdomain.test",
    role: "Product Designer",
    department: "Product Design",
    level: "L4",
  },
];

describe("selectEmployees", () => {
  it("selects matching employees without duplicates and reports shortages", async () => {
    const result = await selectEmployees(
      [
        { department: "Engineering", level: "L4", count: 2 },
        { department: "Engineering", level: "L5", count: 1 },
      ],
      sampleEmployees
    );

    expect(result.selected.map((e) => e.email)).toEqual([
      "aarav.sharma@northstar.local",
      "diya.patel@northstar.local",
    ]);
    expect(result.hasShortage).toBe(true);
    expect(result.shortages).toEqual([
      {
        requirement: { department: "Engineering", level: "L4", count: 2 },
        requested: 2,
        matched: 1,
        missing: 1,
      },
    ]);
  });

  it("does not expose any send function from lib/meetings.ts", () => {
    expect("sendMeetingInvite" in meetingsModule).toBe(false);
  });
});

describe("createMeetingDraft", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid Asia/Kolkata dates and times", async () => {
    await expect(
      createMeetingDraft({
        date: "2026-02-30",
        time: "14:30",
        participants: [{ name: "Aarav", email: "aarav.sharma@northstar.local" }],
        subject: "Sync",
        body: "Agenda",
      })
    ).rejects.toThrow();

    await expect(
      createMeetingDraft({
        date: "2026-12-06",
        time: "25:00",
        participants: [{ name: "Aarav", email: "aarav.sharma@northstar.local" }],
        subject: "Sync",
        body: "Agenda",
      })
    ).rejects.toThrow();
  });

  it("saves a meeting draft with status pending", async () => {
    let insertedPayload: Record<string, unknown> | null = null;
    mockGetSupabaseServerClient.mockReturnValue({
      auth: { getUser: mockGetUser },
      from: vi.fn(() => ({
        insert: vi.fn((payload: Record<string, unknown>) => {
          insertedPayload = payload;
          return {
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: {
                  id: DRAFT_ID,
                  ...payload,
                  delivery_results: [],
                  sent_at: null,
                  created_at: "2026-12-05T06:00:00Z",
                },
                error: null,
              }),
            })),
          };
        }),
      })),
    });

    const draft = await createMeetingDraft({
      date: "2026-12-06",
      time: "14:30",
      participants: [sampleEmployees[0]],
      subject: "Architecture Review",
      body: "Reviewing workflow engine.",
    });

    expect(draft.status).toBe("pending");
    expect(insertedPayload).toMatchObject({
      date: "2026-12-06",
      time: "14:30",
      status: "pending",
    });
  });
});

describe("POST /api/meetings/[id]/approve", () => {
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
  });

  it("returns 401 without token and 403 for non-enterprise role", async () => {
    const noAuth = await approveMeetingPost(
      new Request(`http://localhost/api/meetings/${DRAFT_ID}/approve`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: DRAFT_ID }) }
    );
    expect(noAuth.status).toBe(401);

    mockGetSupabaseServerClient.mockReturnValue({
      auth: { getUser: mockGetUser },
    });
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

    const forbiddenRes = await approveMeetingPost(
      new Request(`http://localhost/api/meetings/${DRAFT_ID}/approve`, {
        method: "POST",
        headers: { Authorization: "Bearer personal-token" },
      }),
      { params: Promise.resolve({ id: DRAFT_ID }) }
    );
    expect(forbiddenRes.status).toBe(403);
  });

  it("sends once to allowlisted recipients, blocks non-allowlisted, and records per-recipient success/failure", async () => {
    mockSendMail
      .mockResolvedValueOnce({ messageId: "msg-1" })
      .mockRejectedValueOnce(new Error("Mailbox unavailable"));

    const draftRow = {
      id: DRAFT_ID,
      date: "2026-12-06",
      time: "14:30",
      participants: sampleEmployees,
      subject: "Sprint Planning",
      body: "Please join on time.",
      status: "pending",
      delivery_results: [],
      sent_at: null,
      created_at: "2026-12-05T06:00:00Z",
    };

    let finalUpdatePayload: Record<string, unknown> | null = null;

    mockGetSupabaseServerClient.mockReturnValue({
      auth: { getUser: mockGetUser },
      from: vi.fn(() => ({
        update: vi.fn((payload: Record<string, unknown>) => {
          if (payload.status === "sending") {
            return {
              eq: vi.fn(() => ({
                eq: vi.fn(() => ({
                  select: vi.fn(() => ({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: { ...draftRow, status: "sending" },
                      error: null,
                    }),
                  })),
                })),
              })),
            };
          }

          finalUpdatePayload = payload;
          return {
            eq: vi.fn(() => ({
              select: vi.fn(() => ({
                single: vi.fn().mockResolvedValue({
                  data: { ...draftRow, ...payload },
                  error: null,
                }),
              })),
            })),
          };
        }),
      })),
    });

    const res = await approveMeetingPost(
      new Request(`http://localhost/api/meetings/${DRAFT_ID}/approve`, {
        method: "POST",
        headers: { Authorization: "Bearer ent-token" },
      }),
      { params: Promise.resolve({ id: DRAFT_ID }) }
    );

    expect(res.status).toBe(200);
    expect(mockSendMail).toHaveBeenCalledTimes(2);
    expect(mockSendMail).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        to: "aarav.sharma@northstar.local",
        text: expect.stringContaining("2026-12-06 14:30 IST (Asia/Kolkata)"),
      })
    );
    expect(finalUpdatePayload).toMatchObject({
      status: "partial_failure",
      delivery_results: [
        { email: "aarav.sharma@northstar.local", status: "sent" },
        {
          email: "diya.patel@northstar.local",
          status: "failed",
          error: "Mailbox unavailable",
        },
        {
          email: "outside@otherdomain.test",
          status: "blocked_by_allowlist",
          error: "Recipient is not in EMAIL_ALLOWLIST",
        },
      ],
    });
  });

  it("blocks double sends with 409 when draft is not pending", async () => {
    mockGetSupabaseServerClient.mockReturnValue({
      auth: { getUser: mockGetUser },
      from: vi.fn(() => ({
        update: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: vi.fn(() => ({
              select: vi.fn(() => ({
                maybeSingle: vi
                  .fn()
                  .mockResolvedValue({ data: null, error: null }),
              })),
            })),
          })),
        })),
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: DRAFT_ID, status: "sent" },
              error: null,
            }),
          })),
        })),
      })),
    });

    const res = await approveMeetingPost(
      new Request(`http://localhost/api/meetings/${DRAFT_ID}/approve`, {
        method: "POST",
        headers: { Authorization: "Bearer ent-token" },
      }),
      { params: Promise.resolve({ id: DRAFT_ID }) }
    );

    expect(res.status).toBe(409);
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  it("returns 404 when draft does not exist", async () => {
    mockGetSupabaseServerClient.mockReturnValue({
      auth: { getUser: mockGetUser },
      from: vi.fn(() => ({
        update: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: vi.fn(() => ({
              select: vi.fn(() => ({
                maybeSingle: vi
                  .fn()
                  .mockResolvedValue({ data: null, error: null }),
              })),
            })),
          })),
        })),
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
      })),
    });

    const res = await approveMeetingPost(
      new Request(`http://localhost/api/meetings/${DRAFT_ID}/approve`, {
        method: "POST",
        headers: { Authorization: "Bearer ent-token" },
      }),
      { params: Promise.resolve({ id: DRAFT_ID }) }
    );

    expect(res.status).toBe(404);
    expect(mockSendMail).not.toHaveBeenCalled();
  });
});
