import { z } from "zod";
import { getSupabaseServerClient } from "./supabase/server";

export const MEETING_TIMEZONE = "Asia/Kolkata";

export const EmployeeSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  email: z.string().email(),
  role: z.string().min(1),
  department: z.string().min(1),
  level: z.string().min(1),
});

export type Employee = z.infer<typeof EmployeeSchema>;

export const EmployeeRequirementSchema = z.object({
  department: z.string().trim().min(1).optional(),
  level: z.string().trim().min(1).optional(),
  role: z.string().trim().min(1).optional(),
  count: z.number().int().positive(),
});

export type EmployeeRequirement = z.infer<typeof EmployeeRequirementSchema>;

export interface RequirementShortage {
  requirement: EmployeeRequirement;
  requested: number;
  matched: number;
  missing: number;
}

export interface EmployeeSelectionResult {
  selected: Employee[];
  shortages: RequirementShortage[];
  hasShortage: boolean;
}

export function isValidAsiaKolkataDate(date: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcCheck = new Date(Date.UTC(year, month - 1, day));

  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    return false;
  }

  // Verify round-trip formatting in Asia/Kolkata (noon IST avoids any midnight boundary)
  const istInstant = new Date(`${date}T12:00:00+05:30`);
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: MEETING_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(istInstant);

  return formatted === date;
}

export function isValidAsiaKolkataTime(time: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function formatKolkataDateTime(date: string, time: string): string {
  return `${date} ${time} IST (${MEETING_TIMEZONE})`;
}

export const MeetingParticipantSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1),
  email: z.string().trim().email(),
  role: z.string().trim().min(1).optional(),
  department: z.string().trim().min(1).optional(),
  level: z.string().trim().min(1).optional(),
});

export type MeetingParticipant = z.infer<typeof MeetingParticipantSchema>;

export const MeetingDraftInputSchema = z.object({
  date: z
    .string()
    .refine(isValidAsiaKolkataDate, `date must be YYYY-MM-DD in ${MEETING_TIMEZONE}`),
  time: z
    .string()
    .refine(isValidAsiaKolkataTime, `time must be HH:MM (24h) in ${MEETING_TIMEZONE}`),
  participants: z.array(MeetingParticipantSchema).min(1),
  subject: z.string().trim().min(1),
  body: z.string().trim().min(1),
});

export type MeetingDraftInput = z.infer<typeof MeetingDraftInputSchema>;

export interface MeetingDraftRecord {
  id: string;
  date: string;
  time: string;
  participants: MeetingParticipant[];
  subject: string;
  body: string;
  status: "pending" | "sending" | "sent" | "partial_failure" | "failed";
  delivery_results: unknown[];
  sent_at: string | null;
  created_at: string;
}

export async function selectEmployees(
  requirements: EmployeeRequirement[],
  providedEmployees?: Employee[]
): Promise<EmployeeSelectionResult> {
  const parsedRequirements = z
    .array(EmployeeRequirementSchema)
    .min(1)
    .parse(requirements);

  let pool: Employee[];
  if (providedEmployees) {
    pool = providedEmployees;
  } else {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("employees")
      .select("id, name, email, role, department, level")
      .order("name", { ascending: true });

    if (error) {
      throw new Error(`Failed to fetch employees: ${error.message}`);
    }
    pool = (data ?? []) as Employee[];
  }

  const usedIds = new Set<string>();
  const selected: Employee[] = [];
  const shortages: RequirementShortage[] = [];

  for (const req of parsedRequirements) {
    let matchedCount = 0;

    for (const emp of pool) {
      if (matchedCount >= req.count) {
        break;
      }
      if (usedIds.has(emp.id)) {
        continue;
      }
      if (
        req.department &&
        emp.department.toLowerCase() !== req.department.toLowerCase()
      ) {
        continue;
      }
      if (req.level && emp.level.toLowerCase() !== req.level.toLowerCase()) {
        continue;
      }
      if (req.role && emp.role.toLowerCase() !== req.role.toLowerCase()) {
        continue;
      }

      usedIds.add(emp.id);
      selected.push(emp);
      matchedCount += 1;
    }

    if (matchedCount < req.count) {
      shortages.push({
        requirement: req,
        requested: req.count,
        matched: matchedCount,
        missing: req.count - matchedCount,
      });
    }
  }

  return {
    selected,
    shortages,
    hasShortage: shortages.length > 0,
  };
}

export async function createMeetingDraft(
  input: MeetingDraftInput
): Promise<MeetingDraftRecord> {
  const parsed = MeetingDraftInputSchema.parse(input);
  const supabase = getSupabaseServerClient();

  const { data, error } = await supabase
    .from("meeting_drafts")
    .insert({
      date: parsed.date,
      time: parsed.time,
      participants: parsed.participants,
      subject: parsed.subject,
      body: parsed.body,
      status: "pending",
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(
      `Failed to save meeting draft: ${error?.message ?? "unknown error"}`
    );
  }

  return data as MeetingDraftRecord;
}
