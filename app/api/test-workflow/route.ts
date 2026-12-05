import { NextResponse } from "next/server";
import { requireEnterprise } from "@/lib/auth";
import { badRequest, internalError, parseJsonBody } from "@/lib/http";
import { WorkflowSchema } from "@/lib/schema";
import { testWorkflow } from "@/lib/test-workflow";
import { validateWorkflow } from "@/lib/validate";

export async function POST(request: Request) {
  const auth = await requireEnterprise(request);
  if (!auth.ok) {
    return auth.response;
  }

  const body = await parseJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  const parsed = WorkflowSchema.safeParse(body.data);
  if (!parsed.success) {
    return badRequest("Invalid workflow definition", parsed.error.issues);
  }

  const validation = validateWorkflow(parsed.data);
  if (!validation.valid) {
    return badRequest("Workflow validation failed", validation.errors);
  }

  try {
    const result = testWorkflow(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("POST /api/test-workflow error:", err);
    return internalError();
  }
}
