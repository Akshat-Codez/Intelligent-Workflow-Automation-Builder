import "server-only";
import { getOptionalOpenAiKey } from "./env";
import { WorkflowSchema, type Workflow } from "./schema";
import type { SubmissionStatus } from "./submissions";
import { validateWorkflow } from "./validate";

export interface CompileResult {
  definition: Workflow;
  mode: "openai" | "fallback";
}

export interface PlannerRuleCheck {
  complete: boolean;
  questions: string[];
  mode: "openai" | "fallback";
}

function fallbackCheckRules(
  prompt: string,
  answers?: Record<string, string>
): string[] {
  const combined = `${prompt}\n${Object.values(answers ?? {}).join("\n")}`.toLowerCase();
  const questions: string[] = [];

  const mentionsApproval =
    combined.includes("approv") ||
    combined.includes("manager") ||
    combined.includes("review");

  const hasRejectionRule =
    combined.includes("reject") ||
    combined.includes("deni") ||
    combined.includes("deny") ||
    combined.includes("declin") ||
    combined.includes("auto-approv") ||
    combined.includes("otherwise");

  if (mentionsApproval && !hasRejectionRule) {
    questions.push("What should happen when a request is rejected?");
  }

  const hasCondition =
    /\d+/.test(combined) ||
    combined.includes("above") ||
    combined.includes("over") ||
    combined.includes("below") ||
    combined.includes("under") ||
    combined.includes("if ") ||
    combined.includes("when ");

  if (!hasCondition) {
    questions.push(
      "What condition or threshold determines which approval path a request takes?"
    );
  }

  return questions;
}

export async function checkMissingRules(
  prompt: string,
  answers?: Record<string, string>
): Promise<PlannerRuleCheck> {
  const apiKey = getOptionalOpenAiKey();
  if (!apiKey) {
    const questions = fallbackCheckRules(prompt, answers);
    return {
      complete: questions.length === 0,
      questions,
      mode: "fallback",
    };
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'You are a workflow Planner. Check if the user prompt + answers specify: (1) condition/threshold, (2) approver role if approval is needed, and (3) what happens on rejection/else. Return ONLY JSON: {"complete": boolean, "questions": string[]}. If any rule is missing, set complete: false and list concise questions.',
        },
        {
          role: "user",
          content: JSON.stringify({ prompt, answers: answers ?? {} }),
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI planner failed with status ${res.status}`);
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI planner returned empty content");
  }

  const parsed = JSON.parse(content) as {
    complete?: boolean;
    questions?: unknown;
  };
  const questions = Array.isArray(parsed.questions)
    ? parsed.questions.filter((q): q is string => typeof q === "string" && q.trim().length > 0)
    : [];

  return {
    complete: Boolean(parsed.complete) && questions.length === 0,
    questions,
    mode: "openai",
  };
}

export async function generateWorkflowCandidate(params: {
  prompt: string;
  answers?: Record<string, string>;
  previousErrors?: string[];
  previousDraft?: unknown;
}): Promise<{ raw: unknown; mode: "openai" | "fallback" }> {
  const apiKey = getOptionalOpenAiKey();
  if (!apiKey) {
    const combinedPrompt = [
      params.prompt,
      ...Object.entries(params.answers ?? {}).map(([k, v]) => `${k}: ${v}`),
    ].join("\n");
    return { raw: fallbackCompilePrompt(combinedPrompt), mode: "fallback" };
  }

  const systemPrompt = [
    "Convert the business workflow description into a valid JSON object matching:",
    "{ title: string, fields: [{ id, label, type: 'text'|'number', required: boolean }],",
    "steps: [condition | approval | message] }.",
    "condition: { type:'condition', id, if:{ field, op:'>'|'<'|'==', value }, then, else }.",
    "approval: { type:'approval', id, role, onApprove, onReject }.",
    "message: { type:'message', id, intent }.",
    "Rules: condition fields must be required:true; '>' and '<' must use number fields and number values; no loops; all steps reachable from steps[0].",
    "Return ONLY JSON.",
  ].join(" ");

  const userPayload: Record<string, unknown> = {
    prompt: params.prompt,
    answers: params.answers ?? {},
  };
  if (params.previousErrors && params.previousErrors.length > 0) {
    userPayload.fixErrors = params.previousErrors;
    userPayload.previousDraft = params.previousDraft;
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: JSON.stringify(userPayload) },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI builder failed with status ${res.status}`);
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI builder returned empty content");
  }

  return { raw: JSON.parse(content), mode: "openai" };
}

function fallbackCompilePrompt(prompt: string): Workflow {
  const lower = prompt.toLowerCase();
  const numMatch = /(?:above|over|greater than|>=|>)\s*\$?(\d+(?:\.\d+)?)/i.exec(
    prompt
  );
  const threshold = numMatch ? Number(numMatch[1]) : 500;

  if (lower.includes("refund")) {
    return {
      title: "Customer Refund Escalation",
      fields: [
        { id: "amount", label: "Refund Amount ($)", type: "number", required: true },
        { id: "reason", label: "Refund Reason", type: "text", required: true },
      ],
      steps: [
        {
          type: "condition",
          id: "check-refund-amount",
          if: { field: "amount", op: ">", value: threshold },
          then: "support-lead-approval",
          else: "auto-approved-msg",
        },
        {
          type: "approval",
          id: "support-lead-approval",
          role: "support_lead",
          onApprove: "approved-msg",
          onReject: "rejected-msg",
        },
        { type: "message", id: "auto-approved-msg", intent: "notify_auto_approved" },
        { type: "message", id: "approved-msg", intent: "notify_approved" },
        { type: "message", id: "rejected-msg", intent: "notify_rejected" },
      ],
    };
  }

  if (lower.includes("hardware") || lower.includes("laptop") || lower.includes("it ")) {
    return {
      title: "IT Hardware Request",
      fields: [
        { id: "cost", label: "Estimated Cost ($)", type: "number", required: true },
        { id: "item", label: "Hardware Item", type: "text", required: true },
      ],
      steps: [
        {
          type: "condition",
          id: "check-hardware-cost",
          if: { field: "cost", op: ">", value: threshold },
          then: "it-manager-approval",
          else: "auto-approved-msg",
        },
        {
          type: "approval",
          id: "it-manager-approval",
          role: "it_manager",
          onApprove: "approved-msg",
          onReject: "rejected-msg",
        },
        { type: "message", id: "auto-approved-msg", intent: "notify_auto_approved" },
        { type: "message", id: "approved-msg", intent: "notify_approved" },
        { type: "message", id: "rejected-msg", intent: "notify_rejected" },
      ],
    };
  }

  return {
    title: lower.includes("leave") ? "Leave Approval Workflow" : "Expense Approval Workflow",
    fields: [
      {
        id: lower.includes("leave") ? "days" : "amount",
        label: lower.includes("leave") ? "Leave Days" : "Amount ($)",
        type: "number",
        required: true,
      },
      { id: "reason", label: "Reason", type: "text", required: true },
    ],
    steps: [
      {
        type: "condition",
        id: "check-threshold",
        if: {
          field: lower.includes("leave") ? "days" : "amount",
          op: ">",
          value: numMatch ? threshold : lower.includes("leave") ? 3 : 200,
        },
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
}

export async function compileWorkflowFromPrompt(
  prompt: string
): Promise<CompileResult> {
  const apiKey = getOptionalOpenAiKey();
  if (!apiKey) {
    const def = fallbackCompilePrompt(prompt);
    return { definition: def, mode: "fallback" };
  }

  const systemPrompt = [
    "Convert the business workflow description into a valid JSON object matching:",
    "{ title: string, fields: [{ id, label, type: 'text'|'number', required: boolean }],",
    "steps: [condition | approval | message] }.",
    "condition: { type:'condition', id, if:{ field, op:'>'|'<'|'==', value }, then, else }.",
    "approval: { type:'approval', id, role, onApprove, onReject }.",
    "message: { type:'message', id, intent }.",
    "Rules: condition fields must be required:true; '>' and '<' must use number fields and number values; no loops; all steps reachable from steps[0].",
    "Return ONLY JSON.",
  ].join(" ");

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI compile failed with status ${res.status}`);
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI returned empty content");
  }

  const rawJson: unknown = JSON.parse(content);
  const parsed = WorkflowSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error("Compiled AI output failed schema validation");
  }

  const validation = validateWorkflow(parsed.data);
  if (!validation.valid) {
    throw new Error("Compiled AI output failed workflow graph validation");
  }

  return { definition: parsed.data, mode: "openai" };
}

function fallbackDraftMessage(params: {
  workflowTitle: string;
  status: SubmissionStatus;
  data: Record<string, unknown>;
  approverComment?: string;
}): string {
  const summary = Object.entries(params.data)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(", ");
  const note = params.approverComment
    ? ` Reviewer note: "${params.approverComment}".`
    : "";

  if (params.status === "approved") {
    return `Your "${params.workflowTitle}" request (${summary}) has been approved.${note}`;
  }
  if (params.status === "rejected") {
    return `Your "${params.workflowTitle}" request (${summary}) was rejected.${note}`;
  }
  return `Your "${params.workflowTitle}" request (${summary}) is pending review.`;
}

export async function draftConfirmationMessage(params: {
  workflowTitle: string;
  status: SubmissionStatus;
  data: Record<string, unknown>;
  approverComment?: string;
}): Promise<string> {
  const apiKey = getOptionalOpenAiKey();
  if (!apiKey) {
    return fallbackDraftMessage(params);
  }

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content:
              "Draft a concise, professional 2-3 sentence notification email body for a workflow request outcome. Do not alter the status.",
          },
          {
            role: "user",
            content: JSON.stringify(params),
          },
        ],
      }),
    });

    if (!res.ok) {
      return fallbackDraftMessage(params);
    }
    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return payload.choices?.[0]?.message?.content?.trim() || fallbackDraftMessage(params);
  } catch {
    return fallbackDraftMessage(params);
  }
}
