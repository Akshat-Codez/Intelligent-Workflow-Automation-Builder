import { embedMany } from "ai";
import { db } from "../db";
import { getEmbeddingSpec } from "../ai";
import { chunkText } from "./chunker";

export type IngestInput = {
  title: string;
  content: string;
  category?: string;
  source?: string;
  metadata?: Record<string, unknown>;
};

export type IngestResult = {
  documentId: string;
  title: string;
  category: string;
  chunkCount: number;
};

export async function ingestDocument(input: IngestInput): Promise<IngestResult> {
  const title = input.title.trim();
  const content = input.content.trim();
  const category = (input.category ?? "general").trim() || "general";
  const source = (input.source ?? "manual").trim() || "manual";

  const chunks = chunkText(content);
  if (chunks.length === 0) {
    throw new Error("Document content produced zero chunks");
  }

  const embedSpec = getEmbeddingSpec("document");
  const { embeddings } = await embedMany({
    model: embedSpec.model,
    values: chunks,
    providerOptions: embedSpec.providerOptions,
  });

  const { data: doc, error: docError } = await db
    .from("policy_documents")
    .insert({
      title,
      category,
      source,
      content,
      metadata: input.metadata ?? {},
    })
    .select("id, title, category")
    .single();

  if (docError || !doc) {
    throw new Error(`Failed to insert policy document: ${docError?.message ?? "unknown error"}`);
  }

  const rows = chunks.map((chunkContent, index) => ({
    document_id: doc.id,
    chunk_index: index,
    content: chunkContent,
    embedding: embeddings[index],
  }));

  const { error: chunkError } = await db.from("policy_chunks").insert(rows);
  if (chunkError) {
    // Roll back orphan document if chunk insertion fails
    await db.from("policy_documents").delete().eq("id", doc.id);
    throw new Error(`Failed to insert policy chunks: ${chunkError.message}`);
  }

  return {
    documentId: doc.id,
    title: doc.title,
    category: doc.category,
    chunkCount: chunks.length,
  };
}

export async function listDocuments() {
  const { data, error } = await db
    .from("policy_documents")
    .select("id, title, category, source, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw new Error(`Failed to list policy documents: ${error.message}`);
  return data ?? [];
}

export async function deleteDocument(id: string) {
  const { error } = await db.from("policy_documents").delete().eq("id", id);
  if (error) throw new Error(`Failed to delete policy document: ${error.message}`);
}
