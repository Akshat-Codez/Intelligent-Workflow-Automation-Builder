"use client";

import { Button } from "@astryxdesign/core/Button";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { ComponentTheme } from "./component-theme";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Activity, ArrowRight, Bell, BookOpen, CalendarDays, ChevronRight, CircleHelp, ClipboardList, Globe, Info, LayoutDashboard, Layers3, LogIn, Menu, Plus, Settings, X } from "lucide-react";
import { availability, coversDate, dayCount, demoRequests, demoToday, leaveTypes, longDate, readStoredRequests, scenarios, shortDate, teams, workDates, type LeaveRequest, type Team } from "../lib/demo";
import { Avatar, Dashboard, Status, type Page } from "./dashboard";
import { LampToggle } from "./lamp-toggle";
import { AsteriskMark, BlurSettle, GlyphHeadline } from "./leaveos-motion";
import { useThemePreference } from "./use-theme";
import { Calendar } from "./calendar";
import { Policies, Requests, Simulator } from "./views";

const nav = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "requests", label: "Leave requests", icon: ClipboardList },
  { id: "calendar", label: "Team calendar", icon: CalendarDays },
  { id: "simulator", label: "Workforce twin", icon: Activity },
  { id: "policies", label: "Policy library", icon: BookOpen },
] as const;

const content: Record<Page, { label: string; title: string; subtitle: string }> = {
  overview: { label: "Overview", title: "Workforce overview", subtitle: "Track team availability, leave requests, and staffing risks." },
  requests: { label: "Leave requests", title: "Leave requests", subtitle: "Review, search, and track leave across your teams." },
  calendar: { label: "Team calendar", title: "Team calendar", subtitle: "See who’s available and where coverage is thin." },
  simulator: { label: "Workforce twin", title: "Workforce twin", subtitle: "Compare current and projected team coverage before you make a decision." },
  policies: { label: "Policy library", title: "Policy library", subtitle: "Browse leave guidance and staffing expectations for the demo." },
  settings: { label: "Settings", title: "Workspace settings", subtitle: "Manage your local demo preferences." },
};

type Modal = { type: "request"; id: string } | { type: "new" | "notifications" | "about" | "reset" };

function currentPage(): Page {
  const hash = window.location.hash.slice(1);
  return Object.hasOwn(content, hash) ? hash as Page : "overview";
}

export function Workspace({ workspaceName, onSwitch }: { workspaceName: string; onSwitch: () => void }) {
  const [page, setPage] = useState<Page>("overview");
  const [requests, setRequests] = useState(demoRequests);
  const [scenario, setScenario] = useState<{ team: Team; requestId?: string; version: number }>({ team: "Product Design", version: 0 });
  const { theme, preference, mounted, changeTheme, toggleTheme, storageError: themeStorageError } = useThemePreference();
  const [modal, setModal] = useState<Modal | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [storageError, setStorageError] = useState("");
  const [ready, setReady] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const focusScenario = useRef(false);

  useEffect(() => {
    const sync = () => { setPage(currentPage()); setMenuOpen(false); };
    sync();
    window.addEventListener("hashchange", sync);
    try {
      setRequests(readStoredRequests());
    } catch {
      setStorageError("Saved demo settings could not be loaded. The default workspace is displayed.");
    }
    setReady(true);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    if (modal && !dialog.current?.open) dialog.current?.showModal();
    if (!modal && dialog.current?.open) {
      dialog.current.close();
      if (focusScenario.current) {
        focusScenario.current = false;
        document.getElementById("main-content")?.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
    }
  }, [modal]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function navigate(next: Page) {
    window.location.hash = next === "overview" ? "" : next;
    setPage(next);
    setMenuOpen(false);
  }

  function saveRequests(next: LeaveRequest[], message: string) {
    setRequests(next);
    try {
      localStorage.setItem("leaveos-requests-v1", JSON.stringify(next));
      setStorageError("");
      setNotice(message);
    } catch {
      setStorageError("Changes are available for this session. The browser could not save them.");
    }
    setModal(null);
  }

  function decideRequest(id: string, status: "Approved" | "Rejected") {
    saveRequests(
      requests.map(request => request.id === id ? { ...request, status } : request),
      status === "Approved" ? "Request approved." : "Request rejected."
    );
  }

  function simulate(team: Team, requestId?: string) {
    setScenario(previous => ({ team, requestId, version: previous.version + 1 }));
    navigate("simulator");
  }
  function checkRequestCoverage(request: LeaveRequest) {
    focusScenario.current = true;
    simulate(request.team, request.id);
    setModal(null);
  }
  function openRequest(request: LeaveRequest) { setModal({ type: "request", id: request.id }); }

  const pending = requests.filter(request => request.status === "Pending");
  const selected = modal?.type === "request" ? requests.find(request => request.id === modal.id) : null;
  const linkedRequest = requests.find(request => request.id === scenario.requestId);
  const meta = content[page];

  return <ComponentTheme mode={theme}><MotionConfig reducedMotion="user"><div className="app-shell" data-theme={mounted ? theme : undefined}>
    <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); document.getElementById("main-content")?.focus(); }}>Skip to content</a>
    {menuOpen && <button className="nav-overlay" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}
    <aside className={`sidebar ${menuOpen ? "is-open" : ""}`}>
      <a className="brand" href="#" onClick={event => { event.preventDefault(); navigate("overview"); }}><span className="brand-mark"><Layers3 size={22} strokeWidth={2.4} /></span><span>Leave<span className="brand-accent">OS</span></span></a>
      <button className="workspace-picker" aria-label={`${workspaceName}, Manager workspace, about this workspace`} onClick={() => { setMenuOpen(false); setModal({ type: "about" }); }}><span className="workspace-mark">{workspaceName[0].toUpperCase()}</span><span><strong>{workspaceName}</strong><small>Manager workspace</small></span><Info size={14} className="workspace-chevron" /></button>
      <nav aria-label="Workspace">
        <div className="nav-label">Workspace</div>
        {nav.map(({ id, label, icon: Icon }) => <a className="nav-item" href={id === "overview" ? "#" : `#${id}`} aria-current={page === id ? "page" : undefined} key={id} onClick={event => { event.preventDefault(); navigate(id); }}>
          {page === id && <motion.span layoutId="nav-active-pill" className="nav-active-pill" transition={{ type: "spring", stiffness: 420, damping: 36 }} aria-hidden="true" />}
          <Icon size={18} strokeWidth={1.8} /><span>{label}</span>{id === "requests" && pending.length > 0 && <span className="nav-count">{pending.length}</span>}
        </a>)}
      </nav>
      <div className="side-bottom">
        <a className="nav-item" href="#settings" aria-current={page === "settings" ? "page" : undefined} onClick={event => { event.preventDefault(); navigate("settings"); }}>{page === "settings" && <motion.span layoutId="nav-active-pill" className="nav-active-pill" transition={{ type: "spring", stiffness: 420, damping: 36 }} aria-hidden="true" />}<Settings size={18} strokeWidth={1.8} /><span>Settings</span></a>
        <button className="nav-item mobile-switch" onClick={onSwitch}><ChevronRight size={18} strokeWidth={1.5} /><span>Switch workspace</span></button>
        <button className="nav-item" onClick={() => { setMenuOpen(false); setModal({ type: "about" }); }}><CircleHelp size={18} strokeWidth={1.8} /><span>About this demo</span></button>
        <a className="nav-item" href="/"><Globe size={18} strokeWidth={1.8} /><span>Product overview</span></a>
        <a className="nav-item" href="/login"><LogIn size={18} strokeWidth={1.8} /><span>Sign in</span></a>
        <div className="profile"><Avatar name="Alex Morgan" /><span><strong>Alex Morgan</strong><small>Operations Manager</small></span></div>
      </div>
    </aside>
    <div className="main-shell">
      <header className="topbar"><button className="icon-button mobile-menu" aria-label="Open navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Menu size={21} /></button>
        <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{meta.label}</strong></div>
        <div className="topbar-actions"><button className="button switch-workspace" onClick={onSwitch}>Switch workspace</button><span className="demo-badge"><i /> Demo data</span><LampToggle theme={theme} onToggle={toggleTheme} /><button className="icon-button bell" aria-label={`Notifications, ${pending.length} pending requests`} onClick={() => setModal({ type: "notifications" })}><Bell size={19} />{pending.length > 0 && <i />}</button></div>
      </header>
      <main className="main-content" id="main-content" tabIndex={-1}>
        <div className="page-head"><div><div className="page-date"><CalendarDays size={14} /> {longDate(demoToday)} <AsteriskMark spin className="workspace-header-ast" /></div><GlyphHeadline key={page} text={meta.title} speedMs={16} /><BlurSettle key={`${page}-sub`} delay={0.06}><p>{meta.subtitle}</p></BlurSettle></div>
          <button className="button button-primary" onClick={() => setModal({ type: "new" })}><Plus size={18} /> New request</button>
        </div>
        {(storageError || themeStorageError) && <p className="warning-banner" role="alert">{storageError || themeStorageError}</p>}
        {!ready ? <div className="card loading" role="status">Loading workspace…</div> : <AnimatePresence mode="wait">
          <motion.div key={page} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}>
            {page === "overview" && <Dashboard requests={requests} navigate={navigate} onOpen={openRequest} onSimulate={simulate} onDecide={decideRequest} />}
            {page === "requests" && <Requests requests={requests} onOpen={openRequest} onDecide={decideRequest} />}
            {page === "calendar" && <Calendar requests={requests} />}
            {page === "simulator" && <Simulator key={scenario.version} initialTeam={scenario.team} linkedRequest={linkedRequest} requests={requests} onReview={openRequest} />}
            {page === "policies" && <Policies />}
            {page === "settings" && <section className="card settings"><div className="section-head"><div><h2>Workspace type</h2><p>Business workspace</p></div><button className="button button-white" onClick={onSwitch}>Switch workspace</button></div><div className="section-head"><div><h2>Appearance</h2><p>Choose a color theme for this browser.</p></div><SegmentedControl label="Color theme" value={preference} onChange={value => {
              if (value === "light" || value === "dark" || value === "system") changeTheme(value);
            }} size="sm">
              <SegmentedControlItem value="light" label="Light" />
              <SegmentedControlItem value="dark" label="Dark" />
              <SegmentedControlItem value="system" label="System" />
            </SegmentedControl></div><div className="section-head"><div><h2>Demo requests</h2><p>Restore the original requests and decisions.</p></div><button className="button button-white" onClick={() => setModal({ type: "reset" })}>Reset demo</button></div></section>}
          </motion.div>
        </AnimatePresence>}
      </main>
    </div>
    <dialog ref={dialog} className="dialog" aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); setModal(null); }} onClick={event => { if (event.target === dialog.current) setModal(null); }}>
      {modal && <div className="dialog-inner">
        <div className="dialog-head"><h2 id="dialog-title">{modal.type === "new" ? "New leave request" : modal.type === "request" ? "Request details" : modal.type === "notifications" ? "Notifications" : modal.type === "reset" ? "Reset demo requests?" : "About this workspace"}</h2><button className="icon-button" aria-label="Close dialog" onClick={() => setModal(null)}><X size={20} /></button></div>
        {modal.type === "new" && <NewRequestForm onCancel={() => setModal(null)} onSubmit={request => saveRequests([request, ...requests], "Leave request submitted.")} />}
        {selected && <div className="dialog-body">
          <div className="detail-person"><Avatar name={selected.name} color={selected.color} /><div><strong>{selected.name}</strong><small>{selected.team} · {selected.id}</small></div><Status status={selected.status} /></div>
          <dl className="request-details"><div><dt>Leave type</dt><dd>{selected.type}</dd></div><div><dt>Dates</dt><dd>{shortDate(selected.start)} – {shortDate(selected.end)}</dd></div><div><dt>Working days</dt><dd>{dayCount(selected.start, selected.end)}</dd></div></dl>
          {selected.note && <p className="detail-note">{selected.note}</p>}
          {selected.status === "Pending" && <RequestCoverage request={selected} requests={requests} />}
          {selected.status === "Pending" && <div className="dialog-actions">
            <Button label="Check coverage" onClick={() => checkRequestCoverage(selected)} />
            <Button label="Reject" variant="destructive" onClick={() => decideRequest(selected.id, "Rejected")} />
            <Button label="Approve" variant="primary" onClick={() => decideRequest(selected.id, "Approved")} />
          </div>}
        </div>}
        {modal.type === "notifications" && <div className="dialog-body"><p className="muted">{pending.length ? "These requests are waiting for review." : "You’re all caught up."}</p>{pending.map(request => <button key={request.id} className="notification" onClick={() => openRequest(request)}><Avatar name={request.name} color={request.color} /><span><strong>{request.name}</strong><small>{request.type} · {shortDate(request.start)}</small></span><ArrowRight size={16} /></button>)}</div>}
        {modal.type === "about" && <div className="dialog-body"><p>Northstar Studio is a demo organization with 48 employees across three teams. The dashboard uses a fixed June 2026 snapshot so you can reproduce a staffing scenario.</p><p>Requests and preferences are saved in this browser. Approvals update the demo data and calendar locally.</p></div>}
        {modal.type === "reset" && <div className="dialog-body"><p>This removes requests and decisions you added in this browser and restores the sample data.</p><div className="dialog-actions"><button className="button button-white" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" onClick={() => saveRequests(demoRequests, "Demo requests restored.")}>Reset requests</button></div></div>}
      </div>}
    </dialog>
    <AnimatePresence>
      {notice ? <motion.span key="toast" role="status" className="toast" initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.96 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>{notice}</motion.span> : <span key="toast-sr" role="status" className="sr-only" />}
    </AnimatePresence>
  </div></MotionConfig></ComponentTheme>;
}

function RequestCoverage({ request, requests }: { request: LeaveRequest; requests: LeaveRequest[] }) {
  const dates = workDates.filter(date => coversDate(request, date));
  const target = scenarios[request.team].minimum;
  const gaps = dates.filter(date => Math.max(0, availability(request.team, date, requests) - 1) < target);
  const days = dayCount(request.start, request.end);
  return <div className={`request-coverage ${gaps.length ? "has-gap" : ""}`}>
    <Activity size={17} aria-hidden="true" />
    <div><strong>Coverage if approved</strong>
      <p>{dates.length === 0 ? "This request falls outside the demo coverage window." : gaps.length
        ? `Below the staffing target on ${gaps.map(shortDate).join(", ")}.`
        : "Staffing meets target on all measured days."}</p>
      {dates.length > 0 && dates.length < days && <p>{dates.length} of {days} working days fall within the demo coverage window.</p>}
    </div>
  </div>;
}

function NewRequestForm({ onSubmit, onCancel }: { onSubmit: (request: LeaveRequest) => void; onCancel: () => void }) {
  const [start, setStart] = useState(demoToday);
  const [end, setEnd] = useState(demoToday);
  const days = dayCount(start, end);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    if (!name || days < 1 || days > 260) {
      setError("Enter an employee name and choose dates spanning 1–260 working days.");
      return;
    }
    onSubmit({ id: "LV-" + crypto.randomUUID().slice(0, 8), name, start, end, team: form.get("team") as Team, type: String(form.get("type")), status: "Pending", color: "mint", note: String(form.get("note")).trim() });
  }

  return <form className="dialog-body fields" onSubmit={submit}>
    <label>Employee name<input name="name" defaultValue="Alex Morgan" maxLength={80} required /></label>
    <div className="form-row"><label>Team<select name="team" defaultValue="Operations">{teams.map(option => <option key={option}>{option}</option>)}</select></label><label>Leave type<select name="type">{leaveTypes.map(option => <option key={option}>{option}</option>)}</select></label></div>
    <div className="form-row"><label>Start date<input type="date" name="start" min="2026-01-01" max="2027-12-31" value={start} onChange={event => { setStart(event.target.value); if (event.target.value > end) setEnd(event.target.value); }} required /></label><label>End date<input type="date" name="end" min={start || "2026-01-01"} max="2027-12-31" value={end} onChange={event => setEnd(event.target.value)} required /></label></div>
    <p className="muted form-hint" aria-live="polite">{days === 0 ? "0 working days · Weekend only — pick a weekday" : `${days} ${days === 1 ? "working day" : "working days"} · Monday to Friday`}</p>
    <label>Notes (optional)<textarea name="note" maxLength={400} rows={3} placeholder="Add context for the reviewer" /></label>
    {error && <p className="warning-banner" role="alert">{error}</p>}
    <div className="dialog-actions"><button type="button" className="button button-white" onClick={onCancel}>Cancel</button><button type="submit" className="button button-primary">Submit request</button></div>
  </form>;
}
