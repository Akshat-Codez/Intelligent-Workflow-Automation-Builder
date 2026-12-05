"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown, RotateCcw, SlidersHorizontal, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import { useMountedReducedMotion } from "./leaveos-motion";
import {
  availability,
  demoRequests,
  scenarios,
  shortDate,
  teams,
  workDates,
  type Team,
} from "../lib/demo";

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

/**
 * Top hairline reading progress bar synchronized to window scroll.
 */
export function LandingScrollProgress() {
  const reduced = useMountedReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 34, restDelta: 0.001 });

  return (
    <motion.div
      className="landing-scroll-bar"
      style={{ scaleX: reduced ? 0 : scaleX }}
      aria-hidden="true"
    />
  );
}

/**
 * Scene 03: Editorial Problem Statement + Animated Architectural SVG Tension Diagram.
 */
export function ProblemEditorialSection() {
  const reduced = useMountedReducedMotion();

  return (
    <section id="problem" className="landing-section editorial-band">
      <div className="public-container editorial-split">
        <motion.div
          className="editorial-copy"
          initial={reduced ? undefined : { opacity: 0, y: 18 }}
          whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, ease: EASE_EDITORIAL }}
        >
          <div className="chapter-kicker">
            <span className="chapter-num">01</span>
            <span>The blind spot</span>
          </div>
          <h2 className="editorial-heading">
            Leave requests arrive one by one. <em>Staffing risk</em> compounds across teams.
          </h2>
          <p className="editorial-body">
            When an individual approval is made without checking overlapping absences, a single 3-day trip
            can drop a 12-person discipline below its minimum operating threshold. LeaveOS puts the
            projection beside every decision.
          </p>
          <dl className="editorial-facts">
            <div>
              <dt>Snapshot roster</dt>
              <dd>48 staff · 3 teams</dd>
            </div>
            <div>
              <dt>Workweek window</dt>
              <dd>15–26 June 2026</dd>
            </div>
            <div>
              <dt>Decision rule</dt>
              <dd>Deterministic headcount</dd>
            </div>
          </dl>
        </motion.div>

        <div className="editorial-diagram-card" aria-label="Diagram showing how overlapping leave crosses minimum staffing thresholds">
          <div className="diagram-header">
            <span>Product Design · 22–26 Jun impact model</span>
            <span className="diagram-tag">Target: 9 / 12</span>
          </div>
          <svg
            viewBox="0 0 420 220"
            className="tension-svg"
            role="img"
            aria-label="Line diagram illustrating approved coverage at 9 dropping to 8 below the target line when an overlapping request is approved"
          >
            {/* Subtle architectural grid lines */}
            <line x1="36" y1="36" x2="392" y2="36" stroke="var(--border)" strokeDasharray="2 4" strokeWidth="1" />
            <line x1="36" y1="88" x2="392" y2="88" stroke="var(--border)" strokeDasharray="2 4" strokeWidth="1" />
            <line x1="36" y1="140" x2="392" y2="140" stroke="var(--warning)" strokeDasharray="6 5" strokeWidth="1.5" />
            <line x1="36" y1="184" x2="392" y2="184" stroke="var(--border)" strokeWidth="1" />

            <text x="8" y="40" fill="var(--muted-foreground)" fontSize="10" fontFamily="var(--font-mono)">12</text>
            <text x="8" y="92" fill="var(--muted-foreground)" fontSize="10" fontFamily="var(--font-mono)">10</text>
            <text x="8" y="144" fill="var(--warning)" fontSize="10" fontFamily="var(--font-mono)">9 min</text>
            <text x="8" y="188" fill="var(--muted-foreground)" fontSize="10" fontFamily="var(--font-mono)">7</text>

            {/* Baseline approved trajectory */}
            <motion.path
              d="M 48 62 L 132 140 L 216 114 L 300 62 L 384 36"
              fill="none"
              stroke="var(--info)"
              strokeWidth="2"
              strokeDasharray="5 4"
              initial={reduced ? undefined : { pathLength: 0, opacity: 0.3 }}
              whileInView={reduced ? undefined : { pathLength: 1, opacity: 1 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.85, ease: EASE_EDITORIAL }}
            />

            {/* Projected trajectory with overlapping leave */}
            <motion.path
              d="M 48 88 L 132 166 L 216 140 L 300 62 L 384 36"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.75"
              strokeLinecap="round"
              initial={reduced ? undefined : { pathLength: 0 }}
              whileInView={reduced ? undefined : { pathLength: 1 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.95, delay: 0.15, ease: EASE_EDITORIAL }}
            />

            {/* Highlighted threshold breach node at 23 Jun */}
            <motion.circle
              cx="132"
              cy="166"
              r="5.5"
              fill="var(--surface-elevated)"
              stroke="var(--destructive)"
              strokeWidth="2.5"
              initial={reduced ? undefined : { scale: 0, opacity: 0 }}
              whileInView={reduced ? undefined : { scale: 1, opacity: 1 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.35, delay: 0.65, ease: EASE_EDITORIAL }}
            />
            <motion.g
              initial={reduced ? undefined : { opacity: 0, y: 4 }}
              whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.35, delay: 0.72, ease: EASE_EDITORIAL }}
            >
              <rect x="92" y="176" width="84" height="22" rx="5" fill="var(--rose)" stroke="var(--destructive)" strokeWidth="1" />
              <text x="134" y="191" textAnchor="middle" fill="var(--rose-ink)" fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
                23 Jun: 8 / 12
              </text>
            </motion.g>

            {/* X axis labels */}
            {["22 Jun", "23 Jun", "24 Jun", "25 Jun", "26 Jun"].map((label, idx) => (
              <text
                key={label}
                x={48 + idx * 84}
                y="212"
                textAnchor="middle"
                fill="var(--muted-foreground)"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {label}
              </text>
            ))}
          </svg>
          <div className="diagram-legend">
            <span><i className="diag-line diag-current" /> Current approved</span>
            <span><i className="diag-line diag-projected" /> If request approved</span>
            <span><i className="diag-line diag-target" /> Minimum target</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Scene 04: Interactive Product Demonstration powered by real demo.ts coverage logic.
 */
export function InteractiveCoverageDemo() {
  const reduced = useMountedReducedMotion();
  const [selectedTeam, setSelectedTeam] = useState<Team>("Product Design");
  const [includedIds, setIncludedIds] = useState<string[]>(["LV-108"]);
  const [targetOverride, setTargetOverride] = useState<number | null>(null);

  const scenario = scenarios[selectedTeam];
  const target = targetOverride ?? scenario.minimum;
  const weekDates = workDates.slice(5);
  const teamPending = demoRequests.filter(
    (r) =>
      r.team === selectedTeam &&
      r.status === "Pending" &&
      r.start <= weekDates[weekDates.length - 1] &&
      r.end >= weekDates[0]
  );

  const rows = weekDates.map((date) => {
    const current = availability(selectedTeam, date, demoRequests);
    const extra = teamPending.filter(
      (r) => includedIds.includes(r.id) && r.start <= date && r.end >= date
    ).length;
    return {
      date,
      label: shortDate(date),
      current,
      projected: Math.max(0, current - extra),
    };
  });

  const gapCount = rows.filter((r) => r.projected < target).length;

  function selectTeam(next: Team) {
    setSelectedTeam(next);
    const firstPending = demoRequests.find(
      (r) =>
        r.team === next &&
        r.status === "Pending" &&
        r.start <= weekDates[weekDates.length - 1] &&
        r.end >= weekDates[0]
    );
    setIncludedIds(firstPending ? [firstPending.id] : []);
    setTargetOverride(null);
  }

  function toggleRequest(id: string) {
    setIncludedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  // Build SVG coordinates for the interactive chart (400 x 170)
  const padX = 36;
  const stepX = 84;
  const yFor = (val: number) => 142 - (val / scenario.headcount) * 116;
  const currentPath = rows.map((r, i) => `${i === 0 ? "M" : "L"} ${padX + i * stepX} ${yFor(r.current)}`).join(" ");
  const projectedPath = rows.map((r, i) => `${i === 0 ? "M" : "L"} ${padX + i * stepX} ${yFor(r.projected)}`).join(" ");
  const projectedArea = `${projectedPath} L ${padX + (rows.length - 1) * stepX} 142 L ${padX} 142 Z`;
  const targetY = yFor(target);

  return (
    <section id="interactive-demo" className="landing-section">
      <div className="public-container">
        <div className="editorial-section-top">
          <div>
            <div className="chapter-kicker">
              <span className="chapter-num">02</span>
              <span>Interactive demonstration · Northstar Studio data</span>
            </div>
            <h2 className="editorial-heading">Test pending leave against live staffing targets</h2>
            <p className="editorial-body">
              Select a team, toggle pending requests, and adjust the minimum staffing floor. All
              calculations use the same deterministic schedule math as the workspace twin.
            </p>
          </div>
          <Link className="button button-white" href="/#simulator">
            Open full twin <ArrowRight size={15} />
          </Link>
        </div>

        <div className="demo-sandbox">
          <div className="demo-controls">
            <div className="demo-team-tabs" role="tablist" aria-label="Select team for coverage simulation">
              {teams.map((team) => {
                const active = selectedTeam === team;
                return (
                  <button
                    key={team}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`demo-tab ${active ? "is-active" : ""}`}
                    onClick={() => selectTeam(team)}
                  >
                    {active && (
                      <motion.span
                        layoutId="landing-demo-tab-pill"
                        className="demo-tab-pill"
                        transition={{ type: "spring", stiffness: 400, damping: 34 }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{team}</span>
                  </button>
                );
              })}
            </div>

            <div className="demo-slider-box">
              <div className="demo-slider-head">
                <label htmlFor="landing-min-staff">
                  <SlidersHorizontal size={13} aria-hidden="true" /> Minimum staffing target
                </label>
                <output htmlFor="landing-min-staff">{target} / {scenario.headcount}</output>
              </div>
              <input
                id="landing-min-staff"
                type="range"
                min={1}
                max={scenario.headcount}
                value={target}
                onChange={(e) => setTargetOverride(Number(e.target.value))}
              />
            </div>

            <div className="demo-request-list">
              <div className="demo-list-label">Pending requests overlapping 22–26 Jun</div>
              {teamPending.length === 0 ? (
                <p className="muted">No pending requests for {selectedTeam} in this week.</p>
              ) : (
                teamPending.map((req) => {
                  const checked = includedIds.includes(req.id);
                  return (
                    <label key={req.id} className={`demo-req-item ${checked ? "is-checked" : ""}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRequest(req.id)}
                      />
                      <span>
                        <strong>{req.name}</strong>
                        <small>{req.type} · {shortDate(req.start)}{req.end !== req.start ? ` – ${shortDate(req.end)}` : ""}</small>
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <button
              type="button"
              className="button button-white"
              onClick={() => selectTeam(selectedTeam)}
            >
              <RotateCcw size={14} /> Reset simulation
            </button>
          </div>

          <div className="demo-stage">
            <div className="demo-stage-head">
              <div>
                <strong>{selectedTeam} · Projected availability</strong>
                <span className="muted">22–26 June 2026 ({scenario.headcount} total headcount)</span>
              </div>
              <AnimatePresence mode="wait">
                <motion.span
                  key={`${selectedTeam}-${gapCount}`}
                  className={`coverage-chip ${gapCount > 0 ? "low" : ""}`}
                  initial={reduced ? undefined : { opacity: 0, y: -4 }}
                  animate={reduced ? undefined : { opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: 4 }}
                  transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
                  aria-live="polite"
                >
                  {gapCount > 0 ? <TriangleAlert size={12} aria-hidden="true" /> : <CheckCircle2 size={12} aria-hidden="true" />}
                  {gapCount} {gapCount === 1 ? "day" : "days"} below target
                </motion.span>
              </AnimatePresence>
            </div>

            <svg
              viewBox="0 0 412 168"
              className="demo-chart-svg"
              role="img"
              aria-label={`Interactive ${selectedTeam} chart: ${rows.map((r) => `${r.label} ${r.projected} of ${scenario.headcount}`).join(", ")}. Target ${target}.`}
            >
              <defs>
                <linearGradient id="landing-demo-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              <line x1={padX} y1={142} x2={padX + 4 * stepX} y2={142} stroke="var(--border)" strokeWidth="1" />
              <line x1={padX} y1={targetY} x2={padX + 4 * stepX} y2={targetY} stroke="var(--warning)" strokeDasharray="5 5" strokeWidth="1.5" />
              <text x="6" y={targetY + 3} fill="var(--warning)" fontSize="9.5" fontFamily="var(--font-mono)">{target}</text>

              <path d={projectedArea} fill="url(#landing-demo-area)" />
              <path d={currentPath} fill="none" stroke="var(--info)" strokeDasharray="4 4" strokeWidth="1.8" />
              <motion.path
                d={projectedPath}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2.6"
                strokeLinecap="round"
                animate={{ d: projectedPath }}
                transition={reduced ? { duration: 0 } : { duration: 0.28, ease: EASE_EDITORIAL }}
              />

              {rows.map((r, i) => {
                const cx = padX + i * stepX;
                const cy = yFor(r.projected);
                const isLow = r.projected < target;
                return (
                  <g key={r.date}>
                    <motion.circle
                      cx={cx}
                      cy={cy}
                      r={isLow ? 5 : 4}
                      fill="var(--surface-elevated)"
                      stroke={isLow ? "var(--destructive)" : "var(--primary)"}
                      strokeWidth="2.2"
                      animate={{ cy }}
                      transition={reduced ? { duration: 0 } : { duration: 0.28, ease: EASE_EDITORIAL }}
                    />
                    <text
                      x={cx}
                      y={Math.max(14, cy - 10)}
                      textAnchor="middle"
                      fill={isLow ? "var(--destructive)" : "var(--foreground)"}
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="var(--font-mono)"
                    >
                      {r.projected}
                    </text>
                    <text
                      x={cx}
                      y="160"
                      textAnchor="middle"
                      fill="var(--muted-foreground)"
                      fontSize="10"
                      fontFamily="var(--font-mono)"
                    >
                      {r.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="demo-day-strip">
              {rows.map((r) => {
                const isLow = r.projected < target;
                return (
                  <div key={r.date} className={`demo-day-cell ${isLow ? "is-low" : ""}`}>
                    <small>{r.label}</small>
                    <strong>{r.projected}/{scenario.headcount}</strong>
                    <span>{r.current !== r.projected ? `was ${r.current}` : "unchanged"}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const workflowSteps = [
  {
    num: "01",
    title: "Capture & validate weekday bounds",
    detail: "Requests count Monday–Friday working days automatically and catch weekend-only ranges before submission.",
  },
  {
    num: "02",
    title: "Project overlap against team minimums",
    detail: "Compare baseline team capacity with pending leave across Product Design, Engineering, and Operations before acting.",
  },
  {
    num: "03",
    title: "Approve with instant calendar sync",
    detail: "Every approval or rejection updates the team calendar, pending inbox badge, and coverage alerts across the workspace.",
  },
] as const;

/**
 * Scene 05: Scroll-Driven Workflow Storyboard with connected Champagne spine.
 */
export function WorkflowScrollSection() {
  const reduced = useMountedReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 0.78", "end 0.55"],
  });
  const spineScale = useSpring(scrollYProgress, { stiffness: 180, damping: 28 });

  return (
    <section id="workflow" ref={sectionRef} className="landing-section">
      <div className="public-container">
        <div className="editorial-section-top">
          <div>
            <div className="chapter-kicker">
              <span className="chapter-num">03</span>
              <span>Operational sequence</span>
            </div>
            <h2 className="editorial-heading">From request intake to verified staffing state</h2>
          </div>
        </div>

        <div className="workflow-spine-wrap">
          <div className="workflow-spine-track" aria-hidden="true">
            <motion.div
              className="workflow-spine-fill"
              style={reduced ? { scaleY: 1 } : { scaleY: spineScale }}
            />
          </div>

          <div className="workflow-steps">
            {workflowSteps.map((step, idx) => (
              <motion.article
                key={step.num}
                className="workflow-step-card"
                initial={reduced ? undefined : { opacity: 0, x: -12 }}
                whileInView={reduced ? undefined : { opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.45, delay: idx * 0.08, ease: EASE_EDITORIAL }}
              >
                <span className="workflow-step-num">{step.num}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.detail}</p>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const architecturePillars = [
  {
    label: "Deterministic engine",
    title: "Zero AI dependency for coverage math",
    body: "Headcount projections, weekday counts, and staffing-target flags compute deterministically from the roster and request dates.",
  },
  {
    label: "Human authority",
    title: "Managers hold final approval",
    body: "Pending requests surface risk signals and what-if comparisons, leaving every approval or rejection in human hands.",
  },
  {
    label: "Accessible dual theme",
    title: "Ivory & Obsidian Champagne parity",
    body: "Both themes share one semantic token architecture with reduced-motion support, keyboard navigation, and zero-flash hydration.",
  },
] as const;

/**
 * Scene 07: Credibility & Technical Transparency.
 */
export function CredibilitySection() {
  const reduced = useMountedReducedMotion();

  return (
    <section id="architecture" className="landing-section">
      <div className="public-container">
        <div className="editorial-section-top">
          <div>
            <div className="chapter-kicker">
              <span className="chapter-num">05</span>
              <span>Craft & reliability</span>
            </div>
            <h2 className="editorial-heading">Built for clarity, reversibility, and auditability</h2>
          </div>
        </div>

        <div className="pillars-grid">
          {architecturePillars.map((item, idx) => (
            <motion.article
              key={item.title}
              className="pillar-item"
              initial={reduced ? undefined : { opacity: 0, y: 14 }}
              whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, delay: idx * 0.07, ease: EASE_EDITORIAL }}
            >
              <span className="pillar-label">{item.label}</span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}

const faqs = [
  {
    q: "What data does the LeaveOS demo workspace use?",
    a: "It uses a fixed 25 June 2026 snapshot for Northstar Studio (48 employees across Product Design, Engineering, and Operations) so you can reproduce coverage gaps deterministically.",
  },
  {
    q: "Do changes I make in the workspace persist across reloads?",
    a: "Yes. Request approvals, rejections, newly submitted requests, and your Ivory/Obsidian theme choice save in browser localStorage. You can restore the original sample data anytime from Settings → Reset demo.",
  },
  {
    q: "Does toggling pending requests in the simulator approve them?",
    a: "No. Both the landing demonstration and the Workforce Twin simulate projected staffing impacts without changing any request status.",
  },
  {
    q: "How does theme switching handle motion and reduced-motion preferences?",
    a: "Switching between Light, Dark, and System updates semantic CSS variables on the root element without remounting animations, and prefers-reduced-motion disables spatial/scroll transforms cleanly.",
  },
] as const;

/**
 * Scene 08: Interactive FAQ Accordion.
 */
export function LandingFaqSection() {
  const reduced = useMountedReducedMotion();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="landing-section">
      <div className="public-container faq-layout">
        <div>
          <div className="chapter-kicker">
            <span className="chapter-num">06</span>
            <span>Questions</span>
          </div>
          <h2 className="editorial-heading">How the workspace behaves</h2>
          <p className="editorial-body">
            Clear details on the Northstar Studio demo model, persistence, and theme architecture.
          </p>
        </div>

        <div className="faq-list">
          {faqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `faq-panel-${idx}`;
            return (
              <div key={item.q} className={`faq-item ${isOpen ? "is-open" : ""}`}>
                <button
                  type="button"
                  className="faq-trigger"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                >
                  <span>{item.q}</span>
                  <ChevronDown size={16} className="faq-chevron" aria-hidden="true" />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      initial={reduced ? undefined : { height: 0, opacity: 0 }}
                      animate={reduced ? undefined : { height: "auto", opacity: 1 }}
                      exit={reduced ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                      style={{ overflow: "hidden" }}
                    >
                      <p className="faq-answer">{item.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
