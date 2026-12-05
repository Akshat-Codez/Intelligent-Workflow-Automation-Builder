export const LEAVE_DATE_LIMITS = {
  MIN_DATE: "2026-11-01",
  MAX_DATE: "2026-12-31",
  SICK_LEAVE_MAX_DATE: "2027-01-31",
  TIMEZONE: "Asia/Kolkata",
} as const;

export function getTodayInKolkata(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: LEAVE_DATE_LIMITS.TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function isValidIsoDate(date: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export function isSickLeaveType(leaveType?: string): boolean {
  return typeof leaveType === "string" && leaveType.toLowerCase().includes("sick");
}

export function getMaxLeaveDate(leaveType?: string): string {
  return isSickLeaveType(leaveType)
    ? LEAVE_DATE_LIMITS.SICK_LEAVE_MAX_DATE
    : LEAVE_DATE_LIMITS.MAX_DATE;
}

export function validateLeaveDateRange(params: {
  start: string;
  end: string;
  leaveType?: string;
}): string[] {
  const errors: string[] = [];
  const maxDate = getMaxLeaveDate(params.leaveType);

  if (!isValidIsoDate(params.start)) {
    errors.push("Start date must be a valid YYYY-MM-DD date");
  }
  if (!isValidIsoDate(params.end)) {
    errors.push("End date must be a valid YYYY-MM-DD date");
  }
  if (errors.length > 0) {
    return errors;
  }

  if (params.start < LEAVE_DATE_LIMITS.MIN_DATE) {
    errors.push(`Start date cannot be before ${LEAVE_DATE_LIMITS.MIN_DATE}`);
  }
  if (params.end > maxDate) {
    errors.push(`End date cannot be after ${maxDate}`);
  }
  if (params.end < params.start) {
    errors.push("End date cannot be before start date");
  }

  return errors;
}
