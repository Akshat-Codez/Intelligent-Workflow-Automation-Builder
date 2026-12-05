const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

async function signIn(email, password) {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !email || !password) {
    throw new Error(
      "Missing SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, or smoke credentials in env."
    );
  }
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json();
  if (!res.ok || !json.access_token) {
    throw new Error(`Supabase sign-in failed for ${email}: ${res.status}`);
  }
  return json.access_token;
}

async function call(method, path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  console.log(`\n${method} ${path} -> ${res.status}\n${text}`);
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json };
}

function check(ok, message) {
  if (!ok) throw new Error("FAILED: " + message);
  console.log("OK: " + message);
}

const row = (json) => json?.submission ?? json?.workflow ?? json;

const entToken = await signIn(
  process.env.SMOKE_ENTERPRISE_EMAIL,
  process.env.SMOKE_ENTERPRISE_PASSWORD
);

const unauth = await call("GET", "/api/workflows");
check(unauth.status === 401, "unauthenticated request returns 401");

const definition = {
  title: "Smoke Test Expense",
  fields: [{ id: "amount", label: "Amount", type: "number", required: true }],
  steps: [
    { id: "s1", type: "approval", role: "manager", onApprove: "s2", onReject: "s2" },
    { id: "s2", type: "approval", role: "finance", onApprove: "s3", onReject: "s3" },
    { id: "s3", type: "message", intent: "share the outcome" },
  ],
};

const wf = await call("POST", "/api/workflows", definition, entToken);
check(wf.status === 201, "workflow created");
const workflowId = row(wf.json)?.id;
check(workflowId, "workflow id returned");

const sub = await call(
  "POST",
  "/api/submissions",
  { workflowId, data: { amount: 500 } },
  entToken
);
check(sub.status === 201, "submission created");
const id = row(sub.json)?.id;
check(id, "submission id returned");

if (process.env.SMOKE_PERSONAL_EMAIL && process.env.SMOKE_PERSONAL_PASSWORD) {
  const personalToken = await signIn(
    process.env.SMOKE_PERSONAL_EMAIL,
    process.env.SMOKE_PERSONAL_PASSWORD
  );
  const personalCreateWf = await call(
    "POST",
    "/api/workflows",
    definition,
    personalToken
  );
  check(personalCreateWf.status === 403, "personal user blocked from creating workflow");
}

const decide = (decision, stepId) =>
  call("POST", `/api/submissions/${id}/decide`, { decision, stepId }, entToken);

check((await decide("reject", "s1")).status === 200, "first step rejected");
check((await decide("approve", "s2")).status === 200, "second step approved");

const final = await call("GET", `/api/submissions/${id}`, undefined, entToken);
check(final.status === 200, "submission fetched");
check(row(final.json)?.status === "rejected", "final status is rejected");

check((await decide("approve", "s2")).status === 409, "repeat decision blocked");

console.log("\nAll smoke tests passed.");
