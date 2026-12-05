import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get("status")?.trim();

  let query = db
    .from("workflow_runs")
    .select("id, status, input_text, workflow, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (statusFilter) {
    query = query.eq("status", statusFilter);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const runs = (data ?? []).map((row) => ({
    id: row.id,
    status: row.status,
    workflow_name:
      row.workflow && typeof row.workflow === "object" && "name" in row.workflow
        ? String((row.workflow as { name?: unknown }).name ?? "")
        : null,
    input_text: row.input_text,
    created_at: row.created_at,
  }));

  return NextResponse.json(runs);
}
