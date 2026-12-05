import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data: run } = await db.from("workflow_runs").select("*").eq("id", id).single();
  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });

  const { data: traces } = await db
    .from("agent_core_traces")
    .select("*")
    .eq("run_id", id)
    .order("id", { ascending: true });

  return NextResponse.json({ run, traces });
}
