"use client";

import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useEffect, useState, type FormEvent } from "react";
import { CalendarDays, ChevronRight, Layers3, Plus } from "lucide-react";
import { dayCount, leaveTypes, shortDate } from "../lib/demo";

type TimeOff = { id: string; type: string; start: string; end: string };
const entriesKey = "leaveos-personal-time-off-v1";

function localDate() {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, "0")).join("-");
}

export function PersonalDashboard({ name, onSwitch }: { name: string; onSwitch: () => void }) {
  const [entries, setEntries] = useState<TimeOff[]>([]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [today] = useState(localDate);
  useEffect(() => {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(entriesKey) ?? "[]");
      if (Array.isArray(data)) {
        setEntries(data.filter(item => item && typeof item.id === "string" && leaveTypes.includes(item.type) &&
          [item.start, item.end].every(date => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))) && item.start <= item.end));
      }
    } catch {
      setError("The browser could not load your saved entries.");
    }
  }, []);
  const ordered = [...entries].sort((a, b) => a.start.localeCompare(b.start));
  const upcoming = ordered.filter(entry => entry.end >= today);
  const daysPlanned = upcoming.reduce((sum, entry) => sum + dayCount(entry.start < today ? today : entry.start, entry.end), 0);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const start = String(form.get("start"));
    const end = String(form.get("end"));
    if (!dayCount(start, end)) {
      setError("Choose a range that includes at least one working day.");
      return;
    }
    if (entries.some(entry => start <= entry.end && end >= entry.start)) {
      setError("These dates overlap an existing entry.");
      return;
    }
    const next = [...entries, { id: crypto.randomUUID(), type: String(form.get("type")), start, end }];
    try {
      localStorage.setItem(entriesKey, JSON.stringify(next));
      setError("");
      setNotice("Time off added.");
    } catch {
      setError("This entry is available for this session. The browser could not save it.");
    }
    setEntries(next);
    setEditing(false);
  }

  return <div className="app-shell personal-shell">
    <header className="personal-header"><span className="brand"><span className="brand-mark"><Layers3 size={22} strokeWidth={2.4} /></span><span>Leave<span className="brand-accent">OS</span></span></span>
      <button className="button personal-switch" onClick={onSwitch}>Switch workspace <ChevronRight size={15} /></button>
    </header>
    <main className="main-content personal-main">
      <div className="page-head"><div><div className="page-date"><CalendarDays size={16} strokeWidth={1.5} /> Personal workspace</div><h1>My time off</h1><p>{name}’s planner</p></div>
        {!editing && <button className="button button-primary" onClick={() => { setEditing(true); setError(""); }}><Plus size={18} /> Add time off</button>}
      </div>
      <section className="metrics personal-metrics" aria-label="Personal time off summary">
        <div className="metric"><h2 className="metric-top">Upcoming entries</h2><p className="metric-value">{upcoming.length}</p></div>
        <div className="metric"><h2 className="metric-top">Working days planned</h2><p className="metric-value">{daysPlanned}</p></div>
        <div className="metric"><h2 className="metric-top">Next time off</h2><p className="metric-value">{upcoming[0] ? shortDate(upcoming[0].start < today ? today : upcoming[0].start) : "—"}</p></div>
      </section>
      {error && <p className="warning-banner" role="alert">{error}</p>}
      {editing && <section className="card personal-form"><div className="section-head"><h2>Add time off</h2></div>
        <form className="view-body fields" onSubmit={save}>
          <label>Leave type<select name="type">{leaveTypes.map(type => <option key={type}>{type}</option>)}</select></label>
          <div className="form-row"><label>Start date<input type="date" name="start" min="1900-01-01" max="2100-12-31" required /></label><label>End date<input type="date" name="end" min="1900-01-01" max="2100-12-31" required /></label></div>
          <div className="dialog-actions"><button className="button button-white" type="button" onClick={() => { setEditing(false); setError(""); }}>Cancel</button><button className="button button-primary" type="submit">Save time off</button></div>
        </form>
      </section>}
      <section className="card"><div className="section-head"><h2>Time-off history</h2></div>
        {ordered.length ? <div className="table-wrap"><table className="personal-table"><thead><tr><th scope="col">Leave type</th><th scope="col">Dates</th><th scope="col">Working days</th></tr></thead>
          <tbody>{ordered.map(entry => <tr key={entry.id}><th scope="row">{entry.type}</th><td>{shortDate(entry.start)}{entry.start !== entry.end && ` – ${shortDate(entry.end)}`}</td><td>{dayCount(entry.start, entry.end)}</td></tr>)}</tbody>
        </table></div> : <EmptyState title="No time off recorded" description="Add dates to start your planner." icon={<CalendarDays />} />}
      </section>
      <p className="sr-only" role="status">{notice}</p>
    </main>
  </div>;
}
