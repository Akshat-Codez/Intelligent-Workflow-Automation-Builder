import { NextResponse } from "next/server";
import { z } from "zod";
import { ingestDocument, listDocuments } from "@/lib/rag/ingest";
import { errMsg } from "@/lib/db";

export const dynamic = "force-dynamic";

const IngestBody = z.object({
  title: z.string().min(2).max(200),
  content: z.string().min(20).max(50000),
  category: z.string().min(1).max(60).optional(),
  source: z.string().min(1).max(100).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function GET() {
  try {
    const documents = await listDocuments();
    return NextResponse.json(documents);
  } catch (e) {
    return NextResponse.json({ error: errMsg(e) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = IngestBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid document payload", details: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const result = await ingestDocument(parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: errMsg(e) }, { status: 500 });
  }
}
