import { NextResponse } from "next/server";
import { z } from "zod";
import { requireEnterprise } from "@/lib/auth";
import { badRequest, internalError, parseJsonBody } from "@/lib/http";
import { WorkflowSchema } from "@/lib/schema";
import { simulateWorkflow, validateSubmissionData } from "@/lib/submissions";
import { validateWorkflow } from "@/lib/validate";

const SimulateSchema = z.object({
  definition: WorkflowSchema,
  data: z.record(z.unknown()),
  decisions: z.record(z.string().min(1), z.enum(["approve", "reject"])),
});

export async function POST(request: Request) {
  const auth = await requireEnterprise(request);
  if (!auth.ok) {
    return auth.response;
  }

  const body = await parseJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  const parsed = SimulateSchema.safeParse(body.data);
  if (!parsed.success) {
    return badRequest("Invalid simulation payload", parsed.error.issues);
  }

  const validation = validateWorkflow(parsed.data.definition);
  if (!validation.valid) {
    return badRequest("Workflow validation failed", validation.errors);
  }

  const fieldCheck = validateSubmissionData(
    parsed.data.definition.fields,
    parsed.data.data
  );
  if (!fieldCheck.valid) {
    return badRequest("Invalid submission data", fieldCheck.errors);
  }

  try {
    const result = simulateWorkflow(
      parsed.data.definition,
      parsed.data.data,
      parsed.data.decisions
    );
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("POST /api/simulate error:", err);
    return internalError();
  }
}
