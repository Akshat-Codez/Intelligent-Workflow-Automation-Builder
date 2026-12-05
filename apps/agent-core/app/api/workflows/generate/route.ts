import { NextResponse } from "next/server";
import { runPipeline } from "@/lib/agents/orchestrator";
import { errMsg } from "@/lib/db";

export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const text = body?.text;

  if (typeof text !== "string" || text.trim().length < 20 || text.length > 5000) {
    return NextResponse.json({ error: "text must be 20 to 5000 characters" }, { status: 400 });
  }

  const category = typeof body?.category === "string" ? body.category : undefined;
  const useRag = typeof body?.useRag === "boolean" ? body.useRag : true;

  try {
    return NextResponse.json(await runPipeline(text, { category, useRag }));
  } catch (e) {
    return NextResponse.json({ error: errMsg(e) }, { status: 500 });
  }
}
