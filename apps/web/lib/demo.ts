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
  { id: "LV-108", name: "Priya Sharma", team: "Product Design", type: "Annual leave", start: "2026-06-22", end: "2026-06-24", status: "Pending", color: "lavender", note: "Taking a short family trip." },
  { id: "LV-107", name: "Marcus Chen", team: "Engineering", type: "Personal leave", start: "2026-06-23", end: "2026-06-23", status: "Pending", color: "sand", note: "Personal appointment." },
  { id: "LV-106", name: "Sofia Rodriguez", team: "Operations", type: "Annual leave", start: "2026-06-18", end: "2026-06-19", status: "Approved", color: "rose", note: "Planned time off." },
  { id: "LV-105", name: "Nadia Patel", team: "Engineering", type: "Annual leave", start: "2026-06-25", end: "2026-06-26", status: "Pending", color: "mint", note: "Visiting family." },
  { id: "LV-104", name: "Ethan Brooks", team: "Operations", type: "Personal leave", start: "2026-06-26", end: "2026-06-26", status: "Pending", color: "sand", note: "Personal commitment." },
  { id: "LV-103", name: "Amara Okafor", team: "Product Design", type: "Annual leave", start: "2026-06-29", end: "2026-07-01", status: "Pending", color: "rose", note: "Planned holiday." },
];

export const scenarios = {
  "Product Design": { headcount: 12, minimum: 9, baseline: [12, 11, 10, 9, 11, 11, 9, 10, 11, 12] },
  Engineering: { headcount: 24, minimum: 18, baseline: [24, 23, 22, 24, 22, 21, 19, 22, 23, 24] },
  Operations: { headcount: 12, minimum: 9, baseline: [12, 11, 11, 8, 10, 11, 11, 11, 8, 12] },
};

export const workDates = ["15", "16", "17", "18", "19", "22", "23", "24", "25", "26"].map(day => "2026-06-" + day);
export const demoToday = "2026-06-25";
export const demoWeeks = [
  { label: "15–19 June", dates: workDates.slice(0, 5) },
  { label: "22–26 June", dates: workDates.slice(5) },
] as const;

export function coversDate(request: LeaveRequest, date: string) {
  return request.start <= date && request.end >= date;
}

export function shortDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"));
}

export function longDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z")).toUpperCase();
}

export function dayCount(start: string, end: string) {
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
  const approved = requests.filter(request => request.team === team && request.status === "Approved" && coversDate(request, date)).length;
  return Math.max(0, (scenario.baseline[sample] ?? scenario.headcount) - approved);
}

export function projection(date: string, requests: LeaveRequest[]) {
  return teams.reduce((total, team) => total + availability(team, date, requests), 0);
}

export function readStoredRequests(): LeaveRequest[] {
  const stored = localStorage.getItem("leaveos-requests-v1");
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
