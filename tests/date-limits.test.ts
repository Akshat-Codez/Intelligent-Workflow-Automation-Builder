import { describe, expect, it } from "vitest";
import {
  getMaxLeaveDate,
  getTodayInKolkata,
  LEAVE_DATE_LIMITS,
  validateLeaveDateRange,
} from "../lib/date-limits";
import type { WorkflowField } from "../lib/schema";
import { validateSubmissionData } from "../lib/submissions";

const leaveFields: WorkflowField[] = [
  { id: "type", label: "Leave type", type: "text", required: true },
  { id: "start", label: "Start date", type: "text", required: true },
  { id: "end", label: "End date", type: "text", required: true },
];

const expenseFields: WorkflowField[] = [
  { id: "amount", label: "Amount", type: "number", required: true },
  { id: "reason", label: "Reason", type: "text", required: true },
];

describe("LEAVE_DATE_LIMITS & Asia/Kolkata today", () => {
  it("computes today in Asia/Kolkata dynamically", () => {
    // 2026-12-05T20:00:00Z is 2026-12-06 01:30 in Asia/Kolkata (+05:30)
    const kolkataRollover = new Date("2026-12-05T20:00:00Z");
    expect(getTodayInKolkata(kolkataRollover)).toBe("2026-12-06");
  });

  it("allows 2026-11-01 to 2026-12-31 for general leave and up to 2027-01-31 for sick leave", () => {
    expect(LEAVE_DATE_LIMITS.MIN_DATE).toBe("2026-11-01");
    expect(LEAVE_DATE_LIMITS.MAX_DATE).toBe("2026-12-31");
    expect(LEAVE_DATE_LIMITS.SICK_LEAVE_MAX_DATE).toBe("2027-01-31");
    expect(getMaxLeaveDate("Annual leave")).toBe("2026-12-31");
    expect(getMaxLeaveDate("Sick leave")).toBe("2027-01-31");

    expect(
      validateLeaveDateRange({
        start: "2026-11-01",
        end: "2026-12-31",
        leaveType: "Annual leave",
      })
    ).toEqual([]);

    expect(
      validateLeaveDateRange({
        start: "2026-12-28",
        end: "2027-01-31",
        leaveType: "Sick leave",
      })
    ).toEqual([]);
  });

  it("rejects out-of-range dates and end < start", () => {
    expect(
      validateLeaveDateRange({
        start: "2026-10-31",
        end: "2026-11-05",
        leaveType: "Annual leave",
      })
    ).toContain("Start date cannot be before 2026-11-01");

    expect(
      validateLeaveDateRange({
        start: "2026-12-20",
        end: "2027-01-05",
        leaveType: "Annual leave",
      })
    ).toContain("End date cannot be after 2026-12-31");

    expect(
      validateLeaveDateRange({
        start: "2026-12-20",
        end: "2027-02-01",
        leaveType: "Sick leave",
      })
    ).toContain("End date cannot be after 2027-01-31");

    expect(
      validateLeaveDateRange({
        start: "2026-12-10",
        end: "2026-12-08",
        leaveType: "Annual leave",
      })
    ).toContain("End date cannot be before start date");
  });
});

describe("validateSubmissionData leave enforcement", () => {
  it("enforces leave date limits in backend validation while leaving non-leave workflows untouched", () => {
    const badLeave = validateSubmissionData(leaveFields, {
      type: "Annual leave",
      start: "2026-06-22",
      end: "2026-06-24",
    });
    expect(badLeave.valid).toBe(false);

    const validSick = validateSubmissionData(leaveFields, {
      type: "Sick leave",
      start: "2026-12-29",
      end: "2027-01-15",
    });
    expect(validSick.valid).toBe(true);

    const nonLeave = validateSubmissionData(expenseFields, {
      amount: 350,
      reason: "Team travel",
    });
    expect(nonLeave.valid).toBe(true);
  });
});
