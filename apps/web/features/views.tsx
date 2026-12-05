"use client";

import { useState } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { TextInput } from "@astryxdesign/core/TextInput";
import { motion } from "motion/react";
import { ArrowRight, BookOpen, ChevronDown, RotateCcw, TriangleAlert } from "lucide-react";
import { availability, coversDate, demoWeeks, scenarios, shortDate, teams, type LeaveRequest, type Team } from "../lib/demo";
import { Avatar, RequestTable, Status } from "./dashboard";
import { AsteriskMark, useMountedReducedMotion } from "./leaveos-motion";

import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function Requests({ requests, onOpen, onDecide }: { requests: LeaveRequest[]; onOpen: (request: LeaveRequest) => void; onDecide?: (id: string, status: "Approved" | "Rejected") => void }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const visible = requests.filter(request => (filter === "All" || request.status === filter) &&
    `${request.name} ${request.team} ${request.id} ${request.type}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="card">
    <HStack className="view-toolbar" padding={4} gap={3} justify="between" align="center" wrap="wrap">
      <SegmentedControl label="Request status" value={filter} onChange={setFilter} size="sm">
        {["All", "Pending", "Approved", "Rejected"].map(option =>
          <SegmentedControlItem key={option} value={option} label={option} />)}
      </SegmentedControl>
      <TextInput type="search" label="Search requests" isLabelHidden placeholder="Search requests" startIcon="search" hasClear size="sm" value={search} onChange={setSearch} />
    </HStack>
    <RequestTable requests={visible} onOpen={onOpen} onDecide={onDecide} onClear={filter !== "All" || search ? () => { setFilter("All"); setSearch(""); } : undefined} />
  </section>;
}

export function Simulator({ initialTeam, linkedRequest, requests, onReview }: {
  initialTeam: Team;
  linkedRequest?: LeaveRequest;
  requests: LeaveRequest[];
  onReview: (request: LeaveRequest) => void;
}) {
  const reduced = useMountedReducedMotion();
  const [team, setTeam] = useState(initialTeam);
  const [week, setWeek] = useState(() => {
    if (!linkedRequest) return 1;
    const index = demoWeeks.findLastIndex(period => period.dates.some(date => coversDate(linkedRequest, date)));
    return index === -1 ? 1 : index;
  });
  const [included, setIncluded] = useState(() => linkedRequest?.status === "Pending" ? [linkedRequest.id] : []);
  const [targetOverride, setTargetOverride] = useState<number | null>(null);
  const period = demoWeeks[week];
  const scenario = scenarios[team];
  const target = targetOverride ?? scenario.minimum;
  const pending = requests.filter(request => request.team === team && request.status === "Pending" && period.dates.some(date => coversDate(request, date)));
  const simulated = pending.filter(request => included.includes(request.id));
  const comparison = period.dates.map(date => {
    const before = availability(team, date, requests);
    const extra = simulated.filter(request => coversDate(request, date)).length;
    return { date, label: shortDate(date), before, after: Math.max(0, before - extra) };
  });
  const gaps = comparison.filter(day => day.after < target);
  const priorGaps = comparison.filter(day => day.before < target).length;
  const lowest = Math.min(...comparison.map(day => day.after));
  const linkedInPeriod = linkedRequest && period.dates.some(date => coversDate(linkedRequest, date));
  const gapCount = gaps.length;
  function reset() { setIncluded([]); setTargetOverride(null); }

  return <div className="scenario-workspace">
    {linkedRequest && <section className="linked-request" aria-label="Request under review">
      <Avatar name={linkedRequest.name} color={linkedRequest.color} />
      <div className="linked-description"><h2>{linkedRequest.name}</h2>
        <p>{linkedRequest.type} · {shortDate(linkedRequest.start)}{linkedRequest.start !== linkedRequest.end && ` – ${shortDate(linkedRequest.end)}`}</p>
        {!linkedInPeriod && <p>These dates fall outside the selected coverage week.</p>}
      </div>
      <Status status={linkedRequest.status} />
      <button className="button button-white" onClick={() => onReview(linkedRequest)}>Review request <ArrowRight size={15} /></button>
    </section>}
    <div className="sim-grid">
      <section className="card scenario-inputs">
        <div className="section-head"><div><h2>Scenario inputs</h2><p>Choose a team, staffing target, and pending leave.</p></div></div>
        <div className="view-body fields">
          <label>Team<select value={team} onChange={event => { setTeam(event.target.value as Team); setTargetOverride(null); }}>{teams.map(option => <option key={option}>{option}</option>)}</select></label>
          <label>Coverage week<select value={week} onChange={event => setWeek(Number(event.target.value))}>{demoWeeks.map(({ label }, index) => <option value={index} key={label}>{label} 2026</option>)}</select></label>
          <label className="target-control"><span>Minimum staffing <output>{target} of {scenario.headcount}</output></span><input type="range" aria-label="Minimum staffing" min={1} max={scenario.headcount} value={target} onChange={event => setTargetOverride(Number(event.target.value))} /></label>
          <fieldset className="scenario-checklist"><legend>Include pending requests</legend>
            {pending.length ? pending.map(request => <label className="check" key={request.id}>
              <input type="checkbox" checked={included.includes(request.id)} onChange={event => {
                const checked = event.target.checked;
                setIncluded(previous => checked ? [...previous, request.id] : previous.filter(id => id !== request.id));
              }} />
              <span><strong>{request.name}</strong><small>{shortDate(request.start)}{request.start !== request.end && ` – ${shortDate(request.end)}`}</small></span>
            </label>) : <p className="muted">No pending requests overlap this week.</p>}
          </fieldset>
          <button className="button button-white" onClick={reset}><RotateCcw size={15} /> Reset scenario</button>
        </div>
      </section>
      <section className="card scenario-results">
        <div className="section-head"><div><h2>Projected coverage</h2><p>{period.label} 2026 · {team}</p></div></div>
        <div className="scenario-summary" aria-live="polite" aria-atomic="true">
          <div><strong>{simulated.length}</strong><span>{simulated.length === 1 ? "Request included" : "Requests included"}</span></div>
          <div><strong>{lowest}<small> / {scenario.headcount}</small></strong><span>Lowest headcount</span></div>
          <div className={gapCount ? "summary-warning" : ""}><strong>{gapCount}</strong><span>{gapCount === 1 ? "Day below target" : "Days below target"}</span></div>
        </div>
      <div className="chart-toolbar"><div className="chart-legend"><span><i className="legend-solid" /> Projected</span><span><i className="legend-current" /> Current</span><span><i className="legend-dash" /> Target ({target})</span></div></div>
      <div className="sim-chart-wrap"><div className="sim-chart" role="img" aria-label={`Projected ${team} coverage: ${comparison.map(day => `${day.label} ${day.after} of ${scenario.headcount}`).join(", ")}. Target ${target}.`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height: 170 }}>
          <ComposedChart data={comparison} margin={{ top: 10, left: 0, right: 14, bottom: 0 }}>
            <defs><linearGradient id="sim-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart)" stopOpacity={0.34} /><stop offset="55%" stopColor="var(--chart-alt)" stopOpacity={0.14} /><stop offset="100%" stopColor="var(--chart-alt)" stopOpacity={0.02} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: "var(--muted-foreground)", fontSize: 11.5, fontWeight: 600 }} padding={{ left: 10, right: 10 }} />
            <YAxis domain={[0, scenario.headcount]} allowDecimals={false} tickLine={false} axisLine={false} tickMargin={8} width={36} tick={{ fill: "var(--muted-foreground)", fontSize: 11.5, fontWeight: 600 }} />
            <Tooltip cursor={{ stroke: "var(--chart)", strokeDasharray: "3 4" }} content={({ active, payload, label }) => active && payload?.length ? <div className="chart-tip"><strong>{label}</strong><div>Current: {payload[0].payload.before} · Projected: {payload[0].payload.after}</div></div> : null} />
            <Area type="monotone" dataKey="after" stroke="var(--chart)" strokeWidth={2.5} fill="url(#sim-fill)" dot={{ fill: "var(--surface-card)", stroke: "var(--chart)", strokeWidth: 2.2, r: 3.8 }} activeDot={{ r: 5.5, fill: "var(--chart)", stroke: "var(--surface-card)", strokeWidth: 2 }} isAnimationActive={false} />
            <Line type="monotone" dataKey="before" stroke="var(--blue-ink)" strokeWidth={1.8} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
            <ReferenceLine y={target} stroke="var(--target)" strokeDasharray="5 5" strokeWidth={1.5} />
          </ComposedChart>
        </ResponsiveContainer>
      </div></div>
        <div className="table-wrap"><table className="scenario-table">
          <thead><tr><th scope="col">Date</th><th scope="col">Available headcount</th><th scope="col">Staffing gap</th></tr></thead>
          <tbody>{comparison.map(({ date, before, after }, idx) => {
            const gap = target - after;
            return <motion.tr
              key={date}
              className="table-row-animate"
              initial={reduced ? undefined : { opacity: 0, x: (idx + 1) * 10 }}
              animate={reduced ? undefined : { opacity: 1, x: 0 }}
              transition={{ duration: 0.28, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
            ><th scope="row">{shortDate(date)}</th>
              <td><div className="coverage-bars" role="img" aria-label={`Current ${before}, projected ${after}, target ${target}`}>
                <div className="coverage-track" aria-hidden="true">
                  <i className="current-swatch" style={{ width: `${before / scenario.headcount * 100}%` }} />
                  <i className={gap > 0 ? "shortfall-swatch" : "projected-swatch"} style={{ width: `${after / scenario.headcount * 100}%` }} />
                  <i className="target-swatch" style={{ left: `${target / scenario.headcount * 100}%` }} />
                </div>
                <span aria-hidden="true">{before} <ArrowRight size={11} /> {after}</span>
              </div></td>
              <td>{gap > 0 ? <span className="coverage-chip low">{gap} short</span> : <span className="muted">Meets target</span>}</td>
            </motion.tr>;
          })}</tbody>
        </table></div>
        <div className={`scenario-foot ${gapCount ? "has-gap" : ""}`}>
          {gapCount > 0 ? <TriangleAlert size={16} aria-hidden="true" /> : <AsteriskMark className="word-wall-note-ast" />}
          <p><strong>{gapCount} {gapCount === 1 ? "day" : "days"} below target</strong>
            {gapCount !== priorGaps && ` · ${priorGaps} before applying this scenario`}
            <small>{gapCount ? gaps.map(day => shortDate(day.date)).join(", ") : "All projected days meet the selected staffing target."}</small>
          </p>
        </div>
      </section>
    </div>
  </div>;
}

const policies = [
  { name: "Annual leave", summary: "Planning and submitting annual leave", text: "In this demo, request annual leave through the leave form. A manager reviews the request with the team’s scheduled coverage in view." },
  { name: "Personal and sick leave", summary: "Recording short absences", text: "Use the leave type that applies to your absence. The demo form counts weekdays and shows the selected dates before you submit." },
  { name: "Staffing coverage", summary: "Minimum heads available for each team", text: "The demo staffing targets are 9 for Product Design, 18 for Engineering, and 9 for Operations. The workforce twin lets you change the target for a single scenario." }
];

export function Policies() {
  const reduced = useMountedReducedMotion();
  return <section className="card policy-view"><div className="section-head"><div><h2>Sample policies</h2><p>Example guidance for the Northstar Studio demo workspace.</p></div></div>
    {policies.map((policy, idx) => <motion.details
      key={policy.name}
      initial={reduced ? undefined : { opacity: 0, x: (idx + 1) * 12 }}
      animate={reduced ? undefined : { opacity: 1, x: 0 }}
      transition={{ duration: 0.3, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
    ><summary><span className="tile-icon green"><BookOpen size={18} /></span><span><strong>{policy.name}</strong><small>{policy.summary}</small></span><ChevronDown size={16} className="policy-chevron" /></summary><p>{policy.text}</p></motion.details>)}
  </section>;
}
