import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import WebSocket from "ws";

let cachedDb: SupabaseClient | null = null;

export function getDb(): SupabaseClient {
  if (cachedDb) return cachedDb;
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key) {
    throw new Error(
      "Missing Supabase URL/key (set NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY or SUPABASE_URL + SUPABASE_SECRET_KEY)"
    );
  }
  cachedDb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: {
      transport: WebSocket as unknown as NonNullable<
        NonNullable<Parameters<typeof createClient>[2]>["realtime"]
      >["transport"],
    },
  });
  return cachedDb;
}

// Convenience proxy matching `db.from(...)` / `db.rpc(...)` without crashing on module import
export const db = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getDb();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

// Logging must never crash the pipeline
export async function trace(
  runId: string,
  agent: string,
  event: string,
  payload: unknown,
  attempt = 1
) {
  try {
    const { error } = await db
      .from("agent_core_traces")
      .insert({ run_id: runId, agent, event, attempt, payload });
    if (error) console.error("trace write failed:", error.message);
  } catch (e) {
    console.error("trace write failed:", errMsg(e));
  }
}

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
