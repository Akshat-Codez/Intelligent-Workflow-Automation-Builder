import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { internalError, notFound, parseUuidParam } from "@/lib/http";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  const parsedId = parseUuidParam(id, "workflow id");
  if (!parsedId.ok) {
    return parsedId.response;
  }

  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("workflows")
      .select()
      .eq("id", parsedId.id)
      .maybeSingle();

    if (error) {
      console.error("Failed to fetch workflow:", error.message);
      return internalError();
    }

    if (!data) {
      return notFound("Workflow not found");
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    console.error("GET /api/workflows/[id] error:", err);
    return internalError();
  }
}
