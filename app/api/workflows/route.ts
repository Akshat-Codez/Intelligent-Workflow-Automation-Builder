import { NextResponse } from "next/server";
import { requireAuth, requireEnterprise } from "@/lib/auth";
import { badRequest, internalError, parseJsonBody } from "@/lib/http";
import { WorkflowSchema } from "@/lib/schema";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { validateWorkflow } from "@/lib/validate";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("workflows")
      .select()
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Failed to fetch workflows:", error.message);
      return internalError();
    }

    return NextResponse.json(data ?? [], { status: 200 });
  } catch (err) {
    console.error("GET /api/workflows error:", err);
    return internalError();
  }
}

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
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("workflows")
      .insert({ definition: parsed.data })
      .select()
      .single();

    if (error || !data) {
      console.error("Failed to insert workflow:", error?.message);
      return internalError();
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    console.error("POST /api/workflows error:", err);
    return internalError();
  }
}
