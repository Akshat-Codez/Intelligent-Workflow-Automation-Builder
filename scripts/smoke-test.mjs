const BASE = process.env.BASE_URL ?? "http://localhost:3000";

async function call(method, path, body) {
    const res = await fetch(BASE + path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    console.log(`\n${method} ${path} -> ${res.status}\n${text}`);
    let json = null;
    try { json = JSON.parse(text); } catch { }
    return { status: res.status, json };
}

function check(ok, message) {
    if (!ok) throw new Error("FAILED: " + message);
    console.log("OK: " + message);
}

// Responses may be the row itself or wrapped, e.g. { submission: {...} }
const row = (json) =>
    json?.submission ?? json?.workflow ?? json?.data ?? json;

const definition = {
    title: "Smoke Test Expense",
    fields: [{ id: "amount", label: "Amount", type: "number", required: true }],
    steps: [
        { id: "s1", type: "approval", role: "manager", onApprove: "s2", onReject: "s2" },
        { id: "s2", type: "approval", role: "finance", onApprove: "s3", onReject: "s3" },
        { id: "s3", type: "message", intent: "share the outcome" },
    ],
};

const wf = await call("POST", "/api/workflows", definition);
check(wf.status === 201, "workflow created");
const workflowId = row(wf.json)?.id;
check(workflowId, "workflow id returned");

const sub = await call("POST", "/api/submissions", {
    workflowId,
    data: { amount: 500 },
});
check(sub.status === 201, "submission created");
const id = row(sub.json)?.id;
check(id, "submission id returned");

const decide = (decision, stepId) =>
    call("POST", `/api/submissions/${id}/decide`, { decision, stepId });

check((await decide("reject", "s1")).status === 200, "first step rejected");
check((await decide("approve", "s2")).status === 200, "second step approved");

const final = await call("GET", `/api/submissions/${id}`);
check(final.status === 200, "submission fetched");
check(row(final.json)?.status === "rejected", "final status is rejected");

check((await decide("approve", "s2")).status === 409, "repeat decision blocked");

console.log("\nAll smoke tests passed.");