import { getTodayInKolkata } from "./date-limits";

export type Team = "Product Design" | "Engineering" | "Operations";
export type LeaveStatus = "Pending" | "Approved" | "Rejected";
export type LeaveRequest = {
  id: string;
  name: string;
  team: Team;
  type: string;
  start: string;
  end: string;
  status: LeaveStatus;
  color: string;
  note: string;
};

export const teams: Team[] = ["Product Design", "Engineering", "Operations"];
export const leaveTypes = ["Annual leave", "Sick leave", "Personal leave", "Unpaid leave"];
export const demoRequests: LeaveRequest[] = [
  { id: "LV-108", name: "Priya Sharma", team: "Product Design", type: "Annual leave", start: "2026-12-07", end: "2026-12-09", status: "Pending", color: "lavender", note: "Taking a short family trip." },
  { id: "LV-107", name: "Marcus Chen", team: "Engineering", type: "Personal leave", start: "2026-12-08", end: "2026-12-08", status: "Pending", color: "sand", note: "Personal appointment." },
  { id: "LV-106", name: "Sofia Rodriguez", team: "Operations", type: "Annual leave", start: "2026-11-18", end: "2026-11-19", status: "Approved", color: "rose", note: "Planned time off." },
  { id: "LV-105", name: "Nadia Patel", team: "Engineering", type: "Annual leave", start: "2026-12-14", end: "2026-12-15", status: "Pending", color: "mint", note: "Visiting family." },
  { id: "LV-104", name: "Ethan Brooks", team: "Operations", type: "Personal leave", start: "2026-12-21", end: "2026-12-22", status: "Pending", color: "sand", note: "Personal commitment." },
  { id: "LV-103", name: "Amara Okafor", team: "Product Design", type: "Sick leave", start: "2026-12-29", end: "2027-01-05", status: "Pending", color: "rose", note: "Medical recovery extending into early January." },
];

export const scenarios = {
  "Product Design": { headcount: 12, minimum: 9, baseline: [12, 11, 10, 9, 11, 11, 9, 10, 11, 12] },
  Engineering: { headcount: 24, minimum: 18, baseline: [24, 23, 22, 24, 22, 21, 19, 22, 23, 24] },
  Operations: { headcount: 12, minimum: 9, baseline: [12, 11, 11, 8, 10, 11, 11, 11, 8, 12] },
};

export const demoToday = getTodayInKolkata();

function addDaysUtc(isoDate: string, delta: number): string {
  const date = new Date(isoDate + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function getTwoWeekWorkDates(anchorDate: string): string[] {
  const d = new Date(anchorDate + "T00:00:00Z");
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const offsetToMonday = day === 0 ? -6 : 1 - day;
  const currentMonday = addDaysUtc(anchorDate, offsetToMonday);
  const lastMonday = addDaysUtc(currentMonday, -7);

  const dates: string[] = [];
  for (let i = 0; i < 5; i++) dates.push(addDaysUtc(lastMonday, i));
  for (let i = 0; i < 5; i++) dates.push(addDaysUtc(currentMonday, i));
  return dates;
}

export const workDates = getTwoWeekWorkDates(demoToday);
export const demoYesterday = addDaysUtc(demoToday, -1);

export function getMonthWorkDates(yearMonth: string): string[] {
  const [y, m] = yearMonth.split("-").map(Number);
  const cursor = new Date(Date.UTC(y, m - 1, 1));
  const dates: string[] = [];
  while (cursor.getUTCMonth() === m - 1) {
    const dow = cursor.getUTCDay();
    if (dow > 0 && dow < 6) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export function formatMonthYear(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export function shiftYearMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

export function shortDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"));
}

export function longDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z")).toUpperCase();
}

export function dayCount(start: string, end: string) {
  if (!start || !end || end < start) return 0;
  let days = 0;
  const date = new Date(start + "T00:00:00Z");
  const last = new Date(end + "T00:00:00Z");
  while (date <= last) {
    if (date.getUTCDay() > 0 && date.getUTCDay() < 6) days++;
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return days;
}

export function availability(team: Team, date: string, requests: LeaveRequest[]) {
  const sample = workDates.indexOf(date);
  const scenario = scenarios[team];
  const approved = requests.filter(request => request.team === team && request.status === "Approved" && request.start <= date && request.end >= date).length;
  return Math.max(0, (scenario.baseline[sample] ?? scenario.headcount) - approved);
}

export function projection(date: string, requests: LeaveRequest[]) {
  return teams.reduce((total, team) => total + availability(team, date, requests), 0);
}

export const REQUESTS_STORAGE_KEY = "leaveos-requests-v2";

export function readStoredRequests(): LeaveRequest[] {
  const stored = localStorage.getItem(REQUESTS_STORAGE_KEY);
  if (!stored) return demoRequests;
  const parsed: unknown = JSON.parse(stored);
  if (!Array.isArray(parsed) || !parsed.every(item => item && typeof item.id === "string" && typeof item.name === "string" &&
    teams.includes(item.team) && leaveTypes.includes(item.type) &&
    [item.start, item.end].every(date => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))) &&
    ["Pending", "Approved", "Rejected"].includes(item.status) && typeof item.color === "string" && typeof item.note === "string")) {
    throw new Error("Invalid saved requests");
  }
  return parsed as LeaveRequest[];
}
