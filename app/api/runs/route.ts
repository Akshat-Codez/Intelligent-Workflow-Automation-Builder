import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { badRequest, internalError } from "@/lib/http";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const StatusFilterSchema = z.enum(["pending", "approved", "rejected"]);

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status");

  let statusFilter: z.infer<typeof StatusFilterSchema> | undefined;
  if (statusParam !== null) {
    const parsedStatus = StatusFilterSchema.safeParse(statusParam);
    if (!parsedStatus.success) {
      return badRequest("Invalid status filter");
    }
    statusFilter = parsedStatus.data;
  }

  try {
    const supabase = getSupabaseServerClient();
    let query = supabase
      .from("submissions")
      .select()
      .order("created_at", { ascending: false });

    if (statusFilter) {
      query = query.eq("status", statusFilter);
    }

    if (!auth.user.isEnterprise) {
      query = query.eq("submitted_by", auth.user.identity);
    }

    const { data, error } = await query;
    if (error) {
      console.error("Failed to fetch runs:", error.message);
      return internalError();
    }

    return NextResponse.json(data ?? [], { status: 200 });
  } catch (err) {
    console.error("GET /api/runs error:", err);
    return internalError();
  }
}
