import { NextResponse } from "next/server";
import { requireEnterprise } from "@/lib/auth";
import { conflict, internalError, notFound, parseUuidParam } from "@/lib/http";
import { sendMeetingInvite } from "@/lib/mailer";
import type { MeetingDraftRecord } from "@/lib/meetings";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireEnterprise(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  const parsedId = parseUuidParam(id, "meeting draft id");
  if (!parsedId.ok) {
    return parsedId.response;
  }

  try {
    const supabase = getSupabaseServerClient();

    // Atomically claim the pending draft to prevent double sends.
    const { data: claimed, error: claimError } = await supabase
      .from("meeting_drafts")
      .update({ status: "sending" })
      .eq("id", parsedId.id)
      .eq("status", "pending")
      .select()
      .maybeSingle();

    if (claimError) {
      console.error("Failed to claim meeting draft:", claimError.message);
      return internalError();
    }

    if (!claimed) {
      const { data: existing, error: fetchError } = await supabase
        .from("meeting_drafts")
        .select("id, status")
        .eq("id", parsedId.id)
        .maybeSingle();

      if (fetchError) {
        console.error("Failed to check meeting draft:", fetchError.message);
        return internalError();
      }

      if (!existing) {
        return notFound("Meeting draft not found");
      }

      return conflict(
        `Meeting draft cannot be sent (current status: ${existing.status})`
      );
    }

    const draft = claimed as MeetingDraftRecord;
    const outcome = await sendMeetingInvite(draft);

    const { data: updated, error: updateError } = await supabase
      .from("meeting_drafts")
      .update({
        status: outcome.status,
        delivery_results: outcome.deliveryResults,
        sent_at: new Date().toISOString(),
      })
      .eq("id", parsedId.id)
      .select()
      .single();

    if (updateError || !updated) {
      console.error("Failed to update meeting draft results:", updateError?.message);
      return internalError();
    }

    return NextResponse.json(updated, { status: 200 });
  } catch (err) {
    console.error("POST /api/meetings/[id]/approve error:", err);
    return internalError();
  }
}
