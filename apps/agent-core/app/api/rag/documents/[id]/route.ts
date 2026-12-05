import { NextResponse } from "next/server";
import { deleteDocument } from "@/lib/rag/ingest";
import { errMsg } from "@/lib/db";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await deleteDocument(id);
    return NextResponse.json({ deleted: true, id });
  } catch (e) {
    return NextResponse.json({ error: errMsg(e) }, { status: 500 });
  }
}
