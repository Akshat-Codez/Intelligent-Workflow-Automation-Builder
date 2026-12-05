import "server-only";
import { z } from "zod";

const ServerEnvSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = ServerEnvSchema.safeParse({
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid server environment configuration: ${issues}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

const SmtpEnvSchema = z.object({
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive(),
  SMTP_USER: z.string().min(1),
  SMTP_PASS: z.string().min(1),
  SMTP_FROM: z.string().email(),
  EMAIL_ALLOWLIST: z.string().default(""),
});

export interface SmtpEnv {
  SMTP_HOST: string;
  SMTP_PORT: number;
  SMTP_USER: string;
  SMTP_PASS: string;
  SMTP_FROM: string;
  EMAIL_ALLOWLIST: Set<string>;
}

let cachedSmtpEnv: SmtpEnv | null = null;

export function getSmtpEnv(): SmtpEnv {
  if (cachedSmtpEnv) {
    return cachedSmtpEnv;
  }

  const parsed = SmtpEnvSchema.safeParse({
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    SMTP_FROM: process.env.SMTP_FROM,
    EMAIL_ALLOWLIST: process.env.EMAIL_ALLOWLIST ?? "",
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid SMTP environment configuration: ${issues}`);
  }

  const allowlist = new Set(
    parsed.data.EMAIL_ALLOWLIST.split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
  );

  cachedSmtpEnv = {
    SMTP_HOST: parsed.data.SMTP_HOST,
    SMTP_PORT: parsed.data.SMTP_PORT,
    SMTP_USER: parsed.data.SMTP_USER,
    SMTP_PASS: parsed.data.SMTP_PASS,
    SMTP_FROM: parsed.data.SMTP_FROM,
    EMAIL_ALLOWLIST: allowlist,
  };
  return cachedSmtpEnv;
}

export interface AiConfig {
  apiKey: string | null;
  baseUrl: string;
  model: string;
  timeoutMs: number;
}

export function getAiConfig(): AiConfig {
  const apiKey = process.env.OPENAI_API_KEY?.trim() || null;
  const rawBaseUrl =
    process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1";
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  return {
    apiKey,
    baseUrl,
    model,
    timeoutMs: 30_000,
  };
}

export function getOptionalOpenAiKey(): string | null {
  return getAiConfig().apiKey;
}
