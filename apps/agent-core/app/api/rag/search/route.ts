import { NextResponse } from "next/server";
import { z } from "zod";
import { retrievePolicyContext } from "@/lib/rag/retrieve";

const SearchBody = z.object({
  query: z.string().min(3).max(2000),
  topK: z.number().int().min(1).max(15).optional(),
  threshold: z.number().min(0).max(1).optional(),
  category: z.string().nullable().optional(),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = SearchBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid search payload", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const result = await retrievePolicyContext(parsed.data.query, {
    topK: parsed.data.topK,
    threshold: parsed.data.threshold,
    category: parsed.data.category ?? null,
  });

  return NextResponse.json(result);
}
