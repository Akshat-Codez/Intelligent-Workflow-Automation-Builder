import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data: execution } = await db
    .from("workflow_executions")
    .select("*")
    .eq("id", id)
    .single();

  if (!execution) {
    return NextResponse.json({ error: "Execution not found" }, { status: 404 });
  }

  const { data: approvals } = await db
    .from("execution_approvals")
    .select("*")
    .eq("execution_id", id)
    .order("created_at", { ascending: false });

  return NextResponse.json({ execution, approvals: approvals ?? [] });
}
