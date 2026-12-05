import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { openai } from "@ai-sdk/openai";

export const GEMINI_CHAT_MODEL = "gemini-2.5-flash";
export const GEMINI_EMBEDDING_MODEL = "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 1536;

export type AiProviderKind = "gemini" | "openai";

function getGeminiKey(): string | undefined {
  return process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
}

function getOpenAiKey(): string | undefined {
  return process.env.OPENAI_API_KEY?.trim();
}

export function getActiveAiProvider(): AiProviderKind | null {
  if (getGeminiKey()) return "gemini";
  if (getOpenAiKey()) return "openai";
  return null;
}

function getGeminiClient() {
  const apiKey = getGeminiKey();
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY) in environment");
  }
  return createGoogleGenerativeAI({ apiKey });
}

export function getPlannerModel() {
  if (getGeminiKey()) {
    return getGeminiClient()(process.env.GEMINI_PLANNER_MODEL?.trim() || GEMINI_CHAT_MODEL);
  }
  if (getOpenAiKey()) {
    return openai("gpt-4o-mini");
  }
  throw new Error("Missing AI provider key: set GEMINI_API_KEY or OPENAI_API_KEY");
}

export function getBuilderModel() {
  if (getGeminiKey()) {
    return getGeminiClient()(process.env.GEMINI_BUILDER_MODEL?.trim() || GEMINI_CHAT_MODEL);
  }
  if (getOpenAiKey()) {
    return openai("gpt-4o");
  }
  throw new Error("Missing AI provider key: set GEMINI_API_KEY or OPENAI_API_KEY");
}

export function getEmbeddingSpec(purpose: "document" | "query") {
  if (getGeminiKey()) {
    const taskType = purpose === "document" ? "RETRIEVAL_DOCUMENT" : "RETRIEVAL_QUERY";
    return {
      modelId: GEMINI_EMBEDDING_MODEL,
      model: getGeminiClient().embedding(GEMINI_EMBEDDING_MODEL),
      providerOptions: {
        google: {
          outputDimensionality: EMBEDDING_DIMENSIONS,
          taskType,
        },
      },
    };
  }
  if (getOpenAiKey()) {
    return {
      modelId: "text-embedding-3-small",
      model: openai.embedding("text-embedding-3-small"),
      providerOptions: undefined,
    };
  }
  throw new Error("Missing AI provider key: set GEMINI_API_KEY or OPENAI_API_KEY");
}
