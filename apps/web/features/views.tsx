"use client";

import { useState } from "react";
import { BookOpen, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, RotateCcw, Search, TriangleAlert } from "lucide-react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { availability, demoToday, formatMonthYear, getMonthWorkDates, scenarios, shiftYearMonth, shortDate, teams, workDates, type LeaveRequest, type Team } from "../lib/demo";
import { RequestTable } from "./dashboard";

export function Requests({ requests, onOpen, onDecide }: { requests: LeaveRequest[]; onOpen: (request: LeaveRequest) => void; onDecide?: (id: string, status: "Approved" | "Rejected") => void }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const visible = requests.filter(request => (filter === "All" || request.status === filter) &&
    `${request.name} ${request.team} ${request.id} ${request.type}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="card">
    <div className="view-toolbar"><div className="segmented">{["All", "Pending", "Approved", "Rejected"].map(option =>
      <button key={option} aria-pressed={filter === option} onClick={() => setFilter(option)}>{option}</button>)}</div>
      <label className="search-field"><Search size={17} /><input placeholder="Search requests" value={search} onChange={event => setSearch(event.target.value)} aria-label="Search requests" /></label></div>
    <RequestTable requests={visible} onOpen={onOpen} onDecide={onDecide} />
  </section>;
}

export function Calendar({ requests }: { requests: LeaveRequest[] }) {
  const [month, setMonth] = useState(() => demoToday.slice(0, 7));
  const dates = getMonthWorkDates(month).slice(0, 10);
  return <section className="card">
    <div className="section-head"><div><h2>Team availability · {formatMonthYear(month)}</h2><p>Available staff after approved leave.</p></div><div style={{ display: "flex", gap: "8px" }}><button type="button" className="button button-white" aria-label="Previous month" onClick={() => setMonth(prev => shiftYearMonth(prev, -1))}><ChevronLeft size={15} /></button><button type="button" className="button button-white" onClick={() => setMonth(demoToday.slice(0, 7))}>Current month</button><button type="button" className="button button-white" aria-label="Next month" onClick={() => setMonth(prev => shiftYearMonth(prev, 1))}><ChevronRight size={15} /></button></div></div>
    <div className="table-wrap"><table className="coverage-table"><thead><tr><th scope="col">Team</th>{dates.map(date => <th scope="col" key={date}>{shortDate(date)}</th>)}</tr></thead>
      <tbody>{teams.map(team => <tr key={team}><th scope="row">{team}</th>{dates.map(date => {
        const count = availability(team, date, requests);
        const low = count < scenarios[team].minimum;
        return <td key={date}><span className={`coverage-chip ${low ? "low" : ""}`} aria-label={`${count} of ${scenarios[team].headcount} available${low ? ", below target" : ""}`}>{low && <TriangleAlert size={12} aria-hidden="true" />}{count}/{scenarios[team].headcount}</span></td>;
      })}</tr>)}</tbody></table></div>
    <p className="view-note"><CalendarDays size={16} /> Amber cells indicate availability below the team’s staffing target.</p>
  </section>;
}

export function Simulator({ team, onTeam, requests }: { team: Team; onTeam: (team: Team) => void; requests: LeaveRequest[] }) {
  const [included, setIncluded] = useState<string[]>([]);
  const [targetOverride, setTargetOverride] = useState<number | null>(null);
  const scenario = scenarios[team];
  const target = targetOverride ?? scenario.minimum;
  const pending = requests.filter(request => request.team === team && request.status === "Pending" && request.start <= workDates[9] && request.end >= workDates[5]);
  const comparison = workDates.slice(5).map(date => {
    const before = availability(team, date, requests);
    const extra = pending.filter(request => included.includes(request.id) && request.start <= date && request.end >= date).length;
    return { date, label: shortDate(date), before, after: Math.max(0, before - extra) };
  });
  const gaps = comparison.filter(day => day.after < target).length;
  function reset() { setIncluded([]); setTargetOverride(null); }

  return <div className="sim-grid">
    <section className="card view-card">
      <div className="section-head"><div><h2>Scenario inputs</h2><p>Adjust the team’s staffing target and test pending leave.</p></div></div>
      <div className="view-body fields"><label>Team<select value={team} onChange={event => { onTeam(event.target.value as Team); reset(); }}>{teams.map(option => <option key={option}>{option}</option>)}</select></label>
      <label>Minimum staffing <output>{target} of {scenario.headcount}</output><input type="range" min={1} max={scenario.headcount} value={target} onChange={event => setTargetOverride(Number(event.target.value))} /></label>
      <fieldset><legend>Include pending requests</legend>{pending.length ? pending.map(request => <label className="check" key={request.id}><input type="checkbox" checked={included.includes(request.id)} onChange={event => setIncluded(event.target.checked ? [...included, request.id] : included.filter(id => id !== request.id))} /><span><strong>{request.name}</strong><small>{shortDate(request.start)} – {shortDate(request.end)}</small></span></label>) : <p className="muted">No pending requests overlap this week.</p>}</fieldset>
      <button className="button button-white" onClick={reset}><RotateCcw size={15} /> Reset scenario</button></div>
    </section>
    <section className="card"><div className="section-head"><div><h2>Projected coverage</h2><p>{shortDate(workDates[5])} – {shortDate(workDates[9])} · {team}</p></div><span className={`coverage-chip ${gaps ? "low" : ""}`} aria-live="polite">{gaps > 0 && <TriangleAlert size={12} aria-hidden="true" />}{gaps} {gaps === 1 ? "day" : "days"} below target</span></div>
      <div className="chart-toolbar"><div className="chart-legend"><span><i className="legend-solid" /> Projected</span><span><i className="legend-current" /> Current</span><span><i className="legend-dash" /> Target ({target})</span></div></div>
      <div className="sim-chart-wrap"><div className="sim-chart" role="img" aria-label={`Projected ${team} coverage: ${comparison.map(day => `${day.label} ${day.after} of ${scenario.headcount}`).join(", ")}. Target ${target}.`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height: 170 }}>
          <ComposedChart data={comparison} margin={{ top: 10, left: 0, right: 14, bottom: 0 }}>
            <defs><linearGradient id="sim-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart)" stopOpacity={0.34} /><stop offset="55%" stopColor="var(--chart-alt)" stopOpacity={0.14} /><stop offset="100%" stopColor="var(--chart-alt)" stopOpacity={0.02} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: "var(--muted)", fontSize: 11 }} padding={{ left: 8, right: 8 }} />
            <YAxis domain={[0, scenario.headcount]} allowDecimals={false} tickLine={false} axisLine={false} tickMargin={8} width={34} tick={{ fill: "var(--muted)", fontSize: 11 }} />
            <Tooltip cursor={{ stroke: "var(--chart)", strokeDasharray: "3 4" }} content={({ active, payload, label }) => active && payload?.length ? <div className="chart-tip"><strong>{label}</strong><div>Current: {payload[0].payload.before} · Projected: {payload[0].payload.after}</div></div> : null} />
            <Area type="monotone" dataKey="after" stroke="var(--chart)" strokeWidth={2.5} fill="url(#sim-fill)" dot={{ fill: "var(--surface)", stroke: "var(--chart)", strokeWidth: 2, r: 3.2 }} isAnimationActive={false} />
            <Line type="monotone" dataKey="before" stroke="var(--blue-ink)" strokeWidth={1.8} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
            <ReferenceLine y={target} stroke="var(--target)" strokeDasharray="5 5" strokeWidth={1.5} />
          </ComposedChart>
        </ResponsiveContainer>
      </div></div>
      <div className="table-wrap"><table><thead><tr><th scope="col">Date</th><th scope="col">Current</th><th scope="col">Projected</th><th scope="col">Target</th></tr></thead>
      <tbody>{comparison.map(({ date, before, after }) => <tr key={date}><th scope="row">{shortDate(date)}</th><td>{before}</td><td><span className={`coverage-chip ${after < target ? "low" : ""}`}>{after < target && <TriangleAlert size={12} aria-hidden="true" />}{after}</span></td><td>{target}</td></tr>)}</tbody></table></div>
      <p className="view-note">Estimates use the demo roster and approved absences. Scenario changes apply only to this comparison.</p>
    </section>
  </div>;
}

const policies = [
  { name: "Annual leave", summary: "Planning and submitting annual leave", text: "In this demo, request annual leave through the leave form. A manager reviews the request with the team’s scheduled coverage in view." },
  { name: "Personal and sick leave", summary: "Recording short absences", text: "Use the leave type that applies to your absence. The demo form counts weekdays and shows the selected dates before you submit." },
  { name: "Staffing coverage", summary: "Minimum heads available for each team", text: "The demo staffing targets are 9 for Product Design, 18 for Engineering, and 9 for Operations. The workforce twin lets you change the target for a single scenario." }
];

export function Policies() {
  return <section className="card policy-view"><div className="section-head"><div><h2>Sample policies</h2><p>Example guidance for the Northstar Studio demo workspace.</p></div></div>
    {policies.map(policy => <details key={policy.name}><summary><span className="tile-icon green"><BookOpen size={18} /></span><span><strong>{policy.name}</strong><small>{policy.summary}</small></span><ChevronDown size={16} className="policy-chevron" /></summary><p>{policy.text}</p></details>)}
  </section>;
}
