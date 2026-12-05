import "server-only";
import nodemailer from "nodemailer";
import { getSmtpEnv } from "./env";
import {
  formatKolkataDateTime,
  type MeetingDraftRecord,
  type MeetingParticipant,
} from "./meetings";

export interface RecipientDeliveryResult {
  email: string;
  status: "sent" | "failed" | "blocked_by_allowlist";
  error?: string;
}

export interface MeetingSendOutcome {
  status: "sent" | "partial_failure" | "failed";
  deliveryResults: RecipientDeliveryResult[];
}

export async function sendMeetingInvite(
  draft: Pick<MeetingDraftRecord, "date" | "time" | "participants" | "subject" | "body">
): Promise<MeetingSendOutcome> {
  const env = getSmtpEnv();
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  const whenLabel = formatKolkataDateTime(draft.date, draft.time);
  const deliveryResults: RecipientDeliveryResult[] = [];

  for (const participant of draft.participants as MeetingParticipant[]) {
    const normalizedEmail = participant.email.trim().toLowerCase();

    if (!env.EMAIL_ALLOWLIST.has(normalizedEmail)) {
      deliveryResults.push({
        email: participant.email,
        status: "blocked_by_allowlist",
        error: "Recipient is not in EMAIL_ALLOWLIST",
      });
      continue;
    }

    try {
      await transporter.sendMail({
        from: env.SMTP_FROM,
        to: participant.email,
        subject: draft.subject,
        text: `When: ${whenLabel}\n\n${draft.body}`,
      });
      deliveryResults.push({
        email: participant.email,
        status: "sent",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown SMTP error";
      deliveryResults.push({
        email: participant.email,
        status: "failed",
        error: message,
      });
    }
  }

  const sentCount = deliveryResults.filter((r) => r.status === "sent").length;
  let status: MeetingSendOutcome["status"];
  if (sentCount === deliveryResults.length && sentCount > 0) {
    status = "sent";
  } else if (sentCount > 0) {
    status = "partial_failure";
  } else {
    status = "failed";
  }

  return { status, deliveryResults };
}
