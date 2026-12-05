import { embed } from "ai";
import { db, errMsg } from "../db";
import { getEmbeddingSpec } from "../ai";

export type PolicyMatch = {
  id: number;
  documentId: string;
  documentTitle: string;
  category: string;
  content: string;
  similarity: number;
};

export type RetrieveOptions = {
  topK?: number;
  threshold?: number;
  category?: string | null;
};

export type RetrieveResult = {
  matches: PolicyMatch[];
  formattedContext: string;
  warning?: string;
};

export function formatPolicyContext(matches: PolicyMatch[]): string {
  if (matches.length === 0) return "";
  return matches
    .map(
      (m, idx) =>
        `[${idx + 1}] Policy: "${m.documentTitle}" (category: ${m.category}, relevance: ${m.similarity.toFixed(2)})\n${m.content}`
    )
    .join("\n\n");
}

export async function retrievePolicyContext(
  query: string,
  opts: RetrieveOptions = {}
): Promise<RetrieveResult> {
  const topK = opts.topK ?? 5;
  const threshold = opts.threshold ?? 0.28;
  const category = opts.category ?? null;

  try {
    const embedSpec = getEmbeddingSpec("query");
    const { embedding } = await embed({
      model: embedSpec.model,
      value: query,
      providerOptions: embedSpec.providerOptions,
    });

    const { data, error } = await db.rpc("match_policy_chunks", {
      query_embedding: embedding,
      match_threshold: threshold,
      match_count: topK,
      filter_category: category,
    });

    if (error) {
      return { matches: [], formattedContext: "", warning: `RAG query failed: ${error.message}` };
    }

    const matches: PolicyMatch[] = (data ?? []).map((row: Record<string, unknown>) => ({
      id: Number(row.id),
      documentId: String(row.document_id),
      documentTitle: String(row.document_title),
      category: String(row.category),
      content: String(row.content),
      similarity: Number(row.similarity),
    }));

    return {
      matches,
      formattedContext: formatPolicyContext(matches),
    };
  } catch (e) {
    return {
      matches: [],
      formattedContext: "",
      warning: `RAG unavailable: ${errMsg(e)}`,
    };
  }
}
