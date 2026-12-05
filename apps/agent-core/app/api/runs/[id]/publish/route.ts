import { NextResponse } from "next/server";
import { db, trace } from "@/lib/db";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data: run } = await db.from("workflow_runs").select("status").eq("id", id).single();
  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });

  if (run.status !== "approved") {
    return NextResponse.json(
      { error: "Only approved workflows can be published" },
      { status: 409 }
    );
  }

  await db.from("workflow_runs").update({ status: "published" }).eq("id", id);
  await trace(id, "human", "publish", {});
  return NextResponse.json({ status: "published" });
}
