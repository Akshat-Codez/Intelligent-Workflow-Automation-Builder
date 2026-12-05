import { ingestDocument } from "../lib/rag/ingest";

const seedDocs = [
  {
    title: "Corporate Expense Reimbursement Policy",
    category: "finance",
    source: "seed",
    content: `Corporate Expense Reimbursement Policy

1. Submission: Employees must submit itemized receipts within 14 days of purchase.
2. Auto-approval threshold: Expenses of $250 or less with valid receipts are reviewed by Finance Ops and reimbursed directly via payroll within 5 business days.
3. Manager approval: Expenses strictly above $250 and up to $2,500 require Direct Manager approval before Finance processes payment.
4. Executive approval: Expenses above $2,500 require both Direct Manager and VP of Finance approval.`,
  },
  {
    title: "Customer Refund Escalation SOP",
    category: "support",
    source: "seed",
    content: `Customer Refund Escalation SOP

1. Initial triage: Customer Support verifies order ID and refund eligibility within 24 hours.
2. Small refunds: Refunds under $100 may be approved directly by Tier-1 Support.
3. Large refunds: Any refund of $100 or more is classified as a large refund and requires Support Lead approval. Refunds over $1,000 additionally require Finance Controller sign-off.
4. Rejection path: If ineligible, Support sends a written explanation and closes the ticket.`,
  },
];

async function main() {
  for (const doc of seedDocs) {
    const res = await ingestDocument(doc);
    console.log("Seeded:", res);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
