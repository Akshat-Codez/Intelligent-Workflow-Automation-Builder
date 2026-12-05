"use client";

import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { motion } from "motion/react";
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, ClipboardList, Clock3, TriangleAlert, Users, X } from "lucide-react";
import { Area, CartesianGrid, ComposedChart, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { availability, demoToday, projection, scenarios, shortDate, teams, workDates, type LeaveRequest, type Team } from "../lib/demo";
import { AsteriskMark, useMountedReducedMotion } from "./leaveos-motion";

export type Page = "overview" | "requests" | "calendar" | "simulator" | "policies" | "settings";

export function Avatar({ name, color = "mint" }: { name: string; color?: string }) {
  return <span className={`avatar ${color}`} aria-hidden="true">{name.split(" ").slice(0, 2).map(part => part[0]).join("")}</span>;
}

export function Status({ status }: { status: LeaveRequest["status"] }) {
  return <span className={`status ${status.toLowerCase()}`}><i />{status === "Pending" ? "Pending review" : status}</span>;
}

export function RequestTable({ requests, onOpen, onDecide, onClear }: { requests: LeaveRequest[]; onOpen: (request: LeaveRequest) => void; onClear?: () => void; onDecide?: (id: string, status: "Approved" | "Rejected") => void }) {
  const reduced = useMountedReducedMotion();
  if (requests.length === 0) return <EmptyState title="No requests found" description={onClear ? "Try changing your search or status filter." : "New leave requests will appear here."} icon={<ClipboardList />} isCompact actions={onClear && <Button label="Clear filters" size="sm" onClick={onClear} />} />;
  return <div className="table-wrap"><table className="request-table">
    <thead><tr><th scope="col">Employee</th><th scope="col" className="desktop-detail">Leave type</th><th scope="col" className="desktop-detail">Dates</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
    <tbody>{requests.map((request, idx) => <motion.tr
      key={request.id}
      className="table-row-animate"
      initial={reduced ? undefined : { opacity: 0, x: Math.min(24, (idx + 1) * 6) }}
      animate={reduced ? undefined : { opacity: 1, x: 0 }}
      transition={{ duration: 0.28, delay: Math.min(idx * 0.035, 0.22), ease: [0.22, 1, 0.36, 1] }}
    >
      <td><button className="person" onClick={() => onOpen(request)}><Avatar name={request.name} color={request.color} /><span><strong>{request.name}</strong><small>{request.team}</small><small className="mobile-detail">{request.type} · {shortDate(request.start)}{request.end !== request.start && ` – ${shortDate(request.end)}`}</small></span></button></td>
      <td className="desktop-detail">{request.type}</td><td className="date-cell desktop-detail">{shortDate(request.start)}{request.end !== request.start && ` – ${shortDate(request.end)}`}</td>
      <td><Status status={request.status} /></td><td><div className="row-actions">
        {onDecide && request.status === "Pending" && <>
          <button className="icon-button row-arrow row-action-approve desktop-detail" title={`Approve ${request.name}`} aria-label={`Approve request from ${request.name}`} onClick={() => onDecide(request.id, "Approved")}><Check size={15} /></button>
          <button className="icon-button row-arrow row-action-reject desktop-detail" title={`Reject ${request.name}`} aria-label={`Reject request from ${request.name}`} onClick={() => onDecide(request.id, "Rejected")}><X size={15} /></button>
        </>}
        <button className="icon-button row-arrow" aria-label={`Review request from ${request.name}`} onClick={() => onOpen(request)}><ArrowRight size={16} /></button>
      </div></td>
    </motion.tr>)}</tbody>
  </table></div>;
}

export function Dashboard({ requests, navigate, onOpen, onSimulate, onDecide }: { requests: LeaveRequest[]; navigate: (page: Page) => void; onOpen: (request: LeaveRequest) => void; onSimulate: (team: Team) => void; onDecide?: (id: string, status: "Approved" | "Rejected") => void }) {
  const reduced = useMountedReducedMotion();
  const today = projection(demoToday, requests);
  const yesterday = projection("2026-06-24", requests);
  const difference = today - yesterday;
  const pending = requests.filter(request => request.status === "Pending");
  const currentWeek = workDates.slice(5);
  const belowTarget = currentWeek.filter(date => teams.some(team => availability(team, date, requests) < scenarios[team].minimum));
  const metrics = [
    { name: "Available today", value: today, unit: "/ 48", badge: `${Math.round((today / 48) * 100)}%`, detail: difference === 0 ? "Steady since yesterday" : `${Math.abs(difference)} ${difference > 0 ? "more" : "fewer"} than yesterday`, icon: Users, tone: "green", change: difference > 0 ? ArrowUpRight : difference < 0 ? ArrowDownRight : null },
    { name: "Out of office", value: 48 - today, unit: "", badge: "3 teams", detail: "Across 3 teams today", icon: CalendarDays, tone: "blue", change: null },
    { name: "Pending approvals", value: pending.length, unit: "", badge: pending.length ? "In queue" : "Clear", detail: pending.length ? "Awaiting your review" : "Inbox is up to date", icon: Clock3, tone: "amber", change: null },
    { name: "Coverage risk", value: belowTarget.length, unit: belowTarget.length === 1 ? "day" : "days", badge: belowTarget.length ? "Below min" : "Healthy", detail: "Below staffing target this week", icon: Activity, tone: "rose", change: null },
  ];
  const coverageTeam = teams.find(team => currentWeek.some(date => availability(team, date, requests) < scenarios[team].minimum));
  const coverageDay = currentWeek.find(date => coverageTeam && availability(coverageTeam, date, requests) < scenarios[coverageTeam].minimum);
  const pendingTeam = teams.find(team => currentWeek.some(date => requests.some(request =>
    request.team === team && request.status === "Pending" && request.start <= date && request.end >= date) &&
    availability(team, date, requests) - requests.filter(request => request.team === team && request.status === "Pending" && request.start <= date && request.end >= date).length < scenarios[team].minimum));
  return <>
    <section className="metrics" aria-label="Workforce metrics">{metrics.map(({ name, value, unit, badge, detail, icon: Icon, tone, change: Change }, index) =>
      <motion.article
        className="card metric"
        key={name}
        initial={reduced ? undefined : { opacity: 0, y: 12, rotate: (index - 1.5) * 1.4 }}
        animate={reduced ? undefined : { opacity: 1, y: 0, rotate: 0 }}
        whileHover={reduced ? undefined : { y: -3, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] } }}
        transition={{ duration: 0.28, delay: index * 0.045, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="metric-top"><span className={`tile-icon ${tone}`}><Icon size={17} strokeWidth={1.8} /></span><span>{name}</span><span className={`metric-pill ${tone}`}>{badge}</span></div>
        <div className="metric-value">{value}{unit && <span>{unit}</span>}</div>
        <div className={`metric-caption ${Change ? difference > 0 ? "positive" : "negative" : ""}`}>{Change && <Change size={14} />}{detail}</div>
      </motion.article>)}</section>
    <div className="dashboard-grid">
      <CapacityChart requests={requests} />
      <section className="card insights">
        <div className="insights-head"><div className="section-label"><AsteriskMark spin className="workspace-header-ast" /> Coverage watch</div><h2>Needs attention</h2><p>Staffing signals for 22–26 June.</p></div>
        <div className="team-bars" aria-label="Today's team availability">
          {teams.map(team => {
            const count = availability(team, demoToday, requests);
            const { headcount, minimum } = scenarios[team];
            const state = count < minimum ? "low" : count === minimum ? "near" : "";
            return <div className="team-bar-row" key={team}>
              <div className="team-bar-meta"><strong>{team}</strong><span className="team-bar-meta-right">{state && <span className={`team-bar-badge ${state}`}>{state === "low" ? "Below target" : "At target"}</span>}<span>{count}/{headcount}</span></span></div>
              <div className="team-bar-track"><motion.span className={`team-bar-fill ${state}`} style={{ width: `${Math.round(count / headcount * 100)}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.4, delay: 0.12, ease: [0.22, 1, 0.36, 1] }} /></div>
            </div>;
          })}
        </div>
        <div className="insights-content">
          {coverageTeam && coverageDay ? <article className="insight"><span className="tile-icon amber"><TriangleAlert size={17} /></span><div><h3>{coverageTeam} below target</h3><p>{availability(coverageTeam, coverageDay, requests)} available on {shortDate(coverageDay)} against a target of {scenarios[coverageTeam].minimum}.</p><button className="text-button" onClick={() => onSimulate(coverageTeam)}>Review coverage <ArrowRight size={14} /></button></div></article> : <p className="insight-empty">All teams meet their staffing targets this week.</p>}
          {pendingTeam && <article className="insight"><span className="tile-icon green"><Activity size={17} /></span><div><h3>Pending leave may create a gap</h3><p>Check how pending requests affect {pendingTeam} coverage.</p><button className="text-button" onClick={() => onSimulate(pendingTeam)}>Run a scenario <ArrowRight size={14} /></button></div></article>}
        </div>
        <button className="button button-white insight-footer" onClick={() => navigate("simulator")}>Open workforce twin <ArrowUpRight size={15} /></button>
      </section>
    </div>
    <section className="card recent"><div className="section-head"><div><h2>Recent requests</h2><p>The latest leave activity across your teams.</p></div><button className="button button-white" onClick={() => navigate("requests")}>View all requests <ArrowRight size={15} /></button></div>
      <RequestTable requests={requests.slice(0, 3)} onOpen={onOpen} onDecide={onDecide} />
    </section>
  </>;
}

function CapacityChart({ requests }: { requests: LeaveRequest[] }) {
  const [team, setTeam] = useState<Team | "All teams">("All teams");
  const [period, setPeriod] = useState("This week");
  const dates = period === "This week" ? workDates.slice(5) : workDates.slice(0, 5);
  const total = team === "All teams" ? 48 : scenarios[team].headcount;
  const target = team === "All teams" ? 36 : scenarios[team].minimum;
  const data = dates.map(date => {
    const available = team === "All teams" ? projection(date, requests) : availability(team, date, requests);
    return { name: shortDate(date), rate: Math.round(available / total * 100), available };
  });
  return <section className="card chart-card">
    <div className="section-head chart-head"><div><h2>Workforce availability</h2><p>Available headcount across the workweek.</p></div>
      <div className="chart-controls">
        <div className="select-shell"><select aria-label="Filter workforce chart by team" value={team} onChange={event => setTeam(event.target.value as Team | "All teams")}><option>All teams</option>{teams.map(option => <option key={option}>{option}</option>)}</select><ChevronDown size={14} /></div>
        <SegmentedControl label="Chart week" value={period} onChange={setPeriod} size="sm">{["Last week", "This week"].map(option => <SegmentedControlItem key={option} value={option} label={option} />)}</SegmentedControl>
      </div>
    </div>
    <div className="chart-toolbar"><div className="chart-legend"><span><i className="legend-solid" /> Available</span><span><i className="legend-dash" /> Staffing target</span></div></div>
    <div className="chart" role="img" aria-label={`${team} availability, ${period.toLowerCase()}: ${data.map(day => day.name + " " + day.rate + "%").join(", ")}. Staffing target ${Math.round(target / total * 100)}%.`}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 540, height: 215 }}>
        <ComposedChart data={data} margin={{ top: 22, left: 0, right: 14, bottom: 2 }}>
          <defs><linearGradient id="availability-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart)" stopOpacity={0.32} /><stop offset="60%" stopColor="var(--chart-alt)" stopOpacity={0.12} /><stop offset="100%" stopColor="var(--chart-alt)" stopOpacity={0.02} /></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={12} tick={{ fill: "var(--muted-foreground)", fontSize: 11.5, fontWeight: 600 }} padding={{ left: 10, right: 10 }} />
          <YAxis domain={[(min: number) => Math.min(50, Math.floor(min / 10) * 10), 100]} ticks={undefined} tickCount={6} tickFormatter={value => `${value}%`} tickLine={false} axisLine={false} tickMargin={10} width={46} tick={{ fill: "var(--muted-foreground)", fontSize: 11.5, fontWeight: 600 }} />
          <Tooltip cursor={{ stroke: "var(--chart)", strokeDasharray: "3 4" }} content={({ active, payload, label }) => active && payload?.length ? <div className="chart-tip"><strong>{label}</strong><div>{payload[0].payload.available} of {total} available ({payload[0].value}%)</div></div> : null} />
          <Area type="monotone" dataKey="rate" stroke="var(--chart)" strokeWidth={2.5} fill="url(#availability-fill)" dot={{ fill: "var(--surface-card)", stroke: "var(--chart)", strokeWidth: 2.2, r: 4 }} activeDot={{ r: 6, fill: "var(--chart)", stroke: "var(--surface-card)", strokeWidth: 2 }} isAnimationActive={false}>
            <LabelList dataKey="rate" position="top" offset={7} formatter={value => `${value}%`} className="chart-value" />
          </Area>
          <ReferenceLine y={target / total * 100} stroke="var(--target)" strokeDasharray="5 5" strokeWidth={1.5} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  </section>;
}
