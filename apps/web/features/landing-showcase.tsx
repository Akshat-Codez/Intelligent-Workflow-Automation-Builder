"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown, RotateCcw, SlidersHorizontal, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import {
  availability,
  demoRequests,
  projection,
  scenarios,
  shortDate,
  teams,
  workDates,
  type Team,
} from "../lib/demo";
import {
  AsteriskMark,
  InteractiveLedger,
  JaggedWord,
  StaircaseRow,
  SteppedHeading,
  WordFlipWall,
  useMountedReducedMotion,
  type FlipCellItem,
  type LedgerRowItem,
} from "./leaveos-motion";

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
 * Signature Hero Backdrop: calibrated architectural coordinate constellation
 * in Ivory/Obsidian & Champagne hairlines.
 */
export function HeroArchitecturalBackdrop() {
  const reduced = useMountedReducedMotion();

  return (
    <div className="hero-blueprint-wrap" aria-hidden="true">
      <div className="hero-architectural-grid" />
      <svg viewBox="0 0 960 540" className="hero-blueprint-svg" preserveAspectRatio="xMidYMid slice">
        {/* Calibrated coordinate axes */}
        <motion.line
          x1="40"
          y1="112"
          x2="920"
          y2="112"
          stroke="var(--border)"
          strokeWidth="1"
          strokeDasharray="3 6"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={reduced ? { duration: 0 } : { duration: 0.9, ease: EASE_EDITORIAL }}
        />
        <motion.line
          x1="496"
          y1="24"
          x2="496"
          y2="516"
          stroke="var(--border)"
          strokeWidth="1"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={reduced ? { duration: 0 } : { duration: 0.85, delay: 0.1, ease: EASE_EDITORIAL }}
        />
        {/* Concentric architectural calibration rings framing the coverage preview */}
        <motion.circle
          cx="700"
          cy="265"
          r="210"
          fill="none"
          stroke="var(--border)"
          strokeWidth="1"
          strokeDasharray="4 8"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 0.8, scale: 1 }}
          transition={reduced ? { duration: 0 } : { duration: 1.0, delay: 0.15, ease: EASE_EDITORIAL }}
        />
        <motion.circle
          cx="700"
          cy="265"
          r="152"
          fill="none"
          stroke="var(--accent-decorative)"
          strokeWidth="1"
          strokeOpacity="0.42"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={reduced ? { duration: 0 } : { duration: 1.15, delay: 0.25, ease: EASE_EDITORIAL }}
        />
        {/* Corner alignment ticks */}
        <path d="M 40 48 L 40 24 L 64 24" fill="none" stroke="var(--accent-decorative)" strokeWidth="1.2" opacity="0.65" />
        <path d="M 896 24 L 920 24 L 920 48" fill="none" stroke="var(--accent-decorative)" strokeWidth="1.2" opacity="0.65" />
        <path d="M 40 492 L 40 516 L 64 516" fill="none" stroke="var(--accent-decorative)" strokeWidth="1.2" opacity="0.65" />
        <path d="M 896 516 L 920 516 L 920 492" fill="none" stroke="var(--accent-decorative)" strokeWidth="1.2" opacity="0.65" />
      </svg>
    </div>
  );
}

/**
 * 10-day real headcount sparkline inside the hero coverage preview card.
 */
export function HeroCoverageSparkline({ selectedDate }: { selectedDate: string }) {
  const reduced = useMountedReducedMotion();
  const points = workDates.map((d, idx) => {
    const avail = projection(d, demoRequests);
    return {
      date: d,
      label: shortDate(d),
      avail,
      x: 18 + idx * 41,
      y: 52 - ((avail - 34) / 14) * 38,
    };
  });

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x} 58 L ${points[0].x} 58 Z`;
  const active = points.find((p) => p.date === selectedDate) ?? points[points.length - 2];

  return (
    <div className="hero-spark-wrap">
      <div className="hero-spark-head">
        <span>10-day workforce trajectory (15–26 Jun)</span>
        <span className="hero-spark-stat">{active.label}: {active.avail}/48</span>
      </div>
      <svg viewBox="0 0 406 64" className="hero-spark-svg" aria-hidden="true">
        <defs>
          <linearGradient id="hero-spark-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1="18" y1="47" x2="387" y2="47" stroke="var(--warning)" strokeWidth="1" strokeDasharray="3 4" opacity="0.7" />
        <path d={areaPath} fill="url(#hero-spark-fill)" />
        <motion.path
          d={linePath}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.2"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={reduced ? { duration: 0 } : { duration: 0.9, delay: 0.25, ease: EASE_EDITORIAL }}
        />
        {points.map((p) => {
          const isSelected = p.date === selectedDate;
          const isDip = p.avail <= 40;
          return (
            <circle
              key={p.date}
              cx={p.x}
              cy={p.y}
              r={isSelected ? 4.8 : isDip ? 2.8 : 2}
              fill={isSelected ? "var(--primary)" : "var(--surface-elevated)"}
              stroke={isDip ? "var(--destructive)" : "var(--primary)"}
              strokeWidth={isSelected ? 2 : 1.5}
            />
          );
        })}
      </svg>
    </div>
  );
}

const problemNodes = [
  { day: "22 Jun", x: 64, current: 11, projected: 10 },
  { day: "23 Jun", x: 148, current: 9, projected: 8 },
  { day: "24 Jun", x: 232, current: 10, projected: 9 },
  { day: "25 Jun", x: 316, current: 11, projected: 11 },
  { day: "26 Jun", x: 400, current: 12, projected: 12 },
] as const;

/**
 * Scene 03: Editorial Problem Statement + Interactive Animated SVG Tension Diagram.
 */
export function ProblemEditorialSection() {
  const reduced = useMountedReducedMotion();
  const [focusIdx, setFocusIdx] = useState(1); // 23 Jun breach highlighted by default
  const yFor = (v: number) => 182 - (v - 7) * 28; // 12 -> 42, 9 -> 126, 8 -> 154, 7 -> 182
  const focused = problemNodes[focusIdx];

  const currentPath = problemNodes.map((n, i) => `${i === 0 ? "M" : "L"} ${n.x} ${yFor(n.current)}`).join(" ");
  const projectedPath = problemNodes.map((n, i) => `${i === 0 ? "M" : "L"} ${n.x} ${yFor(n.projected)}`).join(" ");

  return (
    <section id="problem" className="landing-section editorial-band">
      <div className="public-container">
        <JaggedWord word="Clarity" />
        <div className="editorial-split">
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
            <SteppedHeading
              lines={["Requests arrive singly.", "Risk compounds fast."]}
              as="h2"
              accentLast
            />
            <p className="editorial-body">
              When an individual approval is made without checking overlapping absences, a single 3-day trip
              can drop a 12-person discipline below its minimum operating threshold. LeaveOS puts the
              projection beside every decision.
            </p>
            <ul className="ruled-list">
              <li><span>Product Design threshold</span><span>9 / 12 minimum</span></li>
              <li><span>Engineering threshold</span><span>18 / 24 minimum</span></li>
              <li><span>Operations threshold</span><span>9 / 12 minimum</span></li>
            </ul>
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
            <span className="diagram-tag">
              {focused.day}: {focused.projected}/12 {focused.projected < 9 ? "(below min 9)" : "(min 9)"}
            </span>
          </div>
          <svg
            viewBox="0 0 436 226"
            className="tension-svg"
            role="img"
            aria-label="Line diagram illustrating approved coverage at 9 dropping to 8 below the target line when an overlapping request is approved"
          >
            {/* Grid lines cleanly offset at x1="56" so Y labels never collide */}
            {[12, 10, 9, 7].map((val) => {
              const y = yFor(val);
              const isMin = val === 9;
              return (
                <g key={val}>
                  <line
                    x1="56"
                    y1={y}
                    x2="414"
                    y2={y}
                    stroke={isMin ? "var(--warning)" : "var(--border)"}
                    strokeDasharray={isMin ? "6 5" : val === 7 ? undefined : "2 4"}
                    strokeWidth={isMin ? "1.5" : "1"}
                  />
                  <text
                    x="48"
                    y={y + 3.5}
                    textAnchor="end"
                    fill={isMin ? "var(--warning)" : "var(--muted-foreground)"}
                    fontSize="10"
                    fontFamily="var(--font-mono)"
                  >
                    {isMin ? "9 min" : val}
                  </text>
                </g>
              );
            })}

            {/* Baseline approved trajectory */}
            <motion.path
              d={currentPath}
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
              d={projectedPath}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.8"
              strokeLinecap="round"
              initial={reduced ? undefined : { pathLength: 0 }}
              whileInView={reduced ? undefined : { pathLength: 1 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.95, delay: 0.15, ease: EASE_EDITORIAL }}
            />

            {/* Interactive daily nodes */}
            {problemNodes.map((n, idx) => {
              const cy = yFor(n.projected);
              const isBreach = n.projected < 9;
              const isFocused = idx === focusIdx;
              return (
                <g
                  key={n.day}
                  style={{ cursor: "pointer" }}
                  onMouseEnter={() => setFocusIdx(idx)}
                  onClick={() => setFocusIdx(idx)}
                >
                  <circle cx={n.x} cy={cy} r="14" fill="transparent" />
                  <circle
                    cx={n.x}
                    cy={cy}
                    r={isFocused ? 6 : 4}
                    fill="var(--surface-elevated)"
                    stroke={isBreach ? "var(--destructive)" : "var(--primary)"}
                    strokeWidth={isFocused ? 2.6 : 2}
                  />
                  <text
                    x={n.x}
                    y="214"
                    textAnchor="middle"
                    fill={isFocused ? "var(--foreground)" : "var(--muted-foreground)"}
                    fontWeight={isFocused ? "700" : "500"}
                    fontSize="10"
                    fontFamily="var(--font-mono)"
                  >
                    {n.day}
                  </text>
                </g>
              );
            })}

            {/* Callout pill anchored cleanly below focused node */}
            <rect
              x={focused.x - 42}
              y={yFor(focused.projected) + 12}
              width="84"
              height="20"
              rx="5"
              fill={focused.projected < 9 ? "var(--rose)" : "var(--surface-recessed)"}
              stroke={focused.projected < 9 ? "var(--destructive)" : "var(--border)"}
              strokeWidth="1"
            />
            <text
              x={focused.x}
              y={yFor(focused.projected) + 25.5}
              textAnchor="middle"
              fill={focused.projected < 9 ? "var(--rose-ink)" : "var(--foreground)"}
              fontSize="10"
              fontWeight="700"
              fontFamily="var(--font-mono)"
            >
              {focused.day}: {focused.projected} / 12
            </text>
          </svg>
          <div className="diagram-legend">
            <span><i className="diag-line diag-current" /> Current approved</span>
            <span><i className="diag-line diag-projected" /> If Priya approved</span>
            <span><i className="diag-line diag-target" /> Minimum target</span>
          </div>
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

  const padX = 38;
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
            <SteppedHeading lines={["Test pending leave against", "live staffing targets"]} as="h2" accentLast />
            <p className="editorial-body">
              Select a team, toggle pending requests, and adjust the minimum staffing floor. All
              calculations use the same deterministic schedule math as the workspace twin.
            </p>
          </div>
          <Link className="button button-white" href="/workspace#simulator">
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
              viewBox="0 0 416 168"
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
              <text x="10" y={targetY + 3.5} fill="var(--warning)" fontSize="9.5" fontFamily="var(--font-mono)">{target}</text>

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
                const delta = r.projected - r.current;
                return (
                  <div key={r.date} className={`demo-day-cell ${isLow ? "is-low" : ""}`}>
                    <small>{r.label}</small>
                    <strong>{r.projected}/{scenario.headcount}</strong>
                    <span>{delta !== 0 ? `${delta} impact` : "unchanged"}</span>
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
    badge: "1–260 workdays",
  },
  {
    num: "02",
    title: "Project overlap against team minimums",
    detail: "Compare baseline team capacity with pending leave across Product Design, Engineering, and Operations before acting.",
    badge: "Real-time twin",
  },
  {
    num: "03",
    title: "Approve with instant calendar sync",
    detail: "Every approval or rejection updates the team calendar, pending inbox badge, and coverage alerts across the workspace.",
    badge: "Reversible state",
  },
] as const;

/**
 * Scene 05: Sticky Split-Screen Scroll-Driven Workflow Storyboard.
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
      <div className="public-container workflow-split">
        <div className="workflow-sticky-col">
          <div className="chapter-kicker">
            <span className="chapter-num">03</span>
            <span>Operational sequence</span>
          </div>
          <h2 className="editorial-heading">From request intake to verified staffing state</h2>
          <p className="editorial-body">
            Every decision moves through a transparent, deterministic pipeline so managers see
            staffing consequences before committing the calendar.
          </p>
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
                <div className="workflow-step-body">
                  <div className="workflow-step-head">
                    <h3>{step.title}</h3>
                    <span className="workflow-step-badge">{step.badge}</span>
                  </div>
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
    label: "01 · Deterministic engine",
    title: "Zero AI dependency for coverage math",
    body: "Headcount projections, weekday counts, and staffing-target flags compute deterministically from the roster and request dates.",
  },
  {
    label: "02 · Human authority",
    title: "Managers hold final approval",
    body: "Pending requests surface risk signals and what-if comparisons, leaving every approval or rejection in human hands.",
  },
  {
    label: "03 · Accessible dual theme",
    title: "Ivory & Obsidian Champagne parity",
    body: "Both themes share one semantic token architecture with reduced-motion support, keyboard navigation, and zero-flash hydration.",
  },
] as const;

/**
 * Scene 07: Credibility & Technical Transparency (Asymmetric editorial layout).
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

        <div className="pillars-asymmetric">
          {architecturePillars.map((item, idx) => (
            <motion.article
              key={item.title}
              className={`pillar-item ${idx === 0 ? "is-featured" : ""}`}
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
          <SteppedHeading lines={["Fair", "questions"]} as="h2" accentLast />
          <p className="editorial-body">
            Clear details on the Northstar Studio demo model, persistence, and theme architecture.
          </p>
          <p className="word-wall-note">
            <AsteriskMark className="word-wall-note-ast" tickOnView />
            <span>Interactive workspace decisions save locally in your browser with one-click reset.</span>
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

const overlapMatrixCells: readonly FlipCellItem[] = [
  { front: "unseen", back: "Product Design" },
  { front: "unseen", back: "9 / 12 target", emphasis: "ok" },
  { front: "unseen", back: "23 Jun · 8/12", emphasis: "low" },
  { front: "unseen", back: "Engineering" },
  { front: "unseen", back: "18 / 24 target", emphasis: "ok" },
  { front: "unseen", back: "Operations" },
  { front: "unseen", back: "9 / 12 floor", emphasis: "ok" },
  { front: "unseen", back: "8 / 12 today", emphasis: "low" },
  { front: "unseen", back: "48 headcount" },
  { front: "unseen", back: "10 workdays" },
  { front: "unseen", back: "Zero AI guesswork" },
  { front: "unseen", back: "Weekday bounds", emphasis: "ok" },
  { front: "unseen", back: "Priya · 23–25 Jun" },
  { front: "unseen", back: "Elena · 25–26 Jun" },
  { front: "unseen", back: "Marcus · 25 Jun" },
  { front: "unseen", back: "1-click decision", emphasis: "ok" },
  { front: "unseen", back: "Live diff line" },
  { front: "unseen", back: "Reversible state" },
  { front: "unseen", back: "Calendar sync" },
  { front: "unseen", back: "Gap warnings", emphasis: "low" },
  { front: "unseen", back: "Policy library" },
  { front: "unseen", back: "Ivory Champagne" },
  { front: "unseen", back: "Obsidian Dark" },
  { front: "unseen", back: "Local storage", emphasis: "ok" },
];

/**
 * SENTI-inspired Struck Giant Word + 24-cell diagonal flip matrix showcase.
 */
export function OverlapMatrixSection() {
  return (
    <section id="signals" className="word-wall-band">
      <div className="public-container">
        <WordFlipWall
          struckWord="Overlap"
          subtitleLines={["is not", "a surprise."]}
          note="Every team target, pending overlap, and weekday count resolves deterministically before an approval commits to the calendar."
          cells={overlapMatrixCells}
        />
      </div>
    </section>
  );
}

const operationalLedgerRows: readonly LedgerRowItem[] = [
  { code: "01", title: "Intake", detail: "Validate Monday–Friday weekday bounds across 1–260 workdays automatically.", metric: "Instant validation" },
  { code: "02", title: "Baseline", detail: "Snapshot active availability across 48 staff and 3 functional teams.", metric: "48 total roster" },
  { code: "03", title: "Twin check", detail: "Test pending requests against minimum staffing thresholds without altering state.", metric: "Non-destructive" },
  { code: "04", title: "Signal flag", detail: "Highlight dates dropping below 9 (Design/Ops) or 18 (Engineering) headcount.", metric: "Risk isolation" },
  { code: "05", title: "Approval", detail: "Record manager decision in one action with instant badge and table sync.", metric: "Human authority" },
  { code: "06", title: "Calendar", detail: "Persist updates locally across overview charts, team matrix, and mobile views.", metric: "Reversible reset" },
];

/**
 * SENTI-inspired 25/75 Numbered Ledger with moving dark highlight bar across workflow rows.
 */
export function OperationalLedgerSection() {
  return (
    <section id="ledger" className="ledger-section">
      <InteractiveLedger
        numeral="02."
        subtitleLines={["Six stages,", "one deterministic", "ledger"]}
        lead="Hover, focus, or scroll row by row to trace how a single request flows through the LeaveOS coverage engine."
        rows={operationalLedgerRows}
        footerNote="Full June 2026 model · 48 staff · 3 teams"
        footerAction={
          <Link className="button button-primary" href="/workspace">
            Inspect live ledger <ArrowRight size={15} />
          </Link>
        }
      />
    </section>
  );
}

/**
 * Staircase-offset upcoming June 2026 staffing checkpoints inspired by SENTI `#live`.
 */
export function StaircaseScheduleBand() {
  const checkpoints = [
    { date: "22 Jun", title: "Engineering steady at target floor", meta: "18 / 24 available · 0 risk", href: "/workspace#calendar" },
    { date: "23 Jun", title: "Product Design pending overlap", meta: "Drops to 8 / 12 if approved · target 9", href: "/workspace#simulator" },
    { date: "25 Jun", title: "Operations below minimum floor", meta: "8 / 12 available today · watch active", href: "/workspace#requests" },
    { date: "26 Jun", title: "Full roster recovery window", meta: "All teams return above target threshold", href: "/workspace#calendar" },
  ];

  return (
    <section className="landing-section">
      <div className="public-container">
        <div className="editorial-section-top">
          <div>
            <div className="chapter-kicker">
              <span className="chapter-num">04b</span>
              <span>Workweek schedule telemetry</span>
            </div>
            <SteppedHeading lines={["Next across", "June 2026"]} as="h2" accentLast />
          </div>
          <Link className="button button-white" href="/workspace#calendar">
            Open team calendar <ArrowRight size={15} />
          </Link>
        </div>

        <ol className="staircase-list" aria-label="Upcoming June 2026 checkpoints">
          {checkpoints.map((item, idx) => (
            <StaircaseRow key={item.date} index={idx} className="ledger-row">
              <span className="ledger-row-code">{item.date}</span>
              <strong className="ledger-row-title">{item.title}</strong>
              <span className="ledger-row-detail">{item.meta}</span>
              <Link className="text-button" href={item.href}>Inspect</Link>
            </StaircaseRow>
          ))}
        </ol>
      </div>
    </section>
  );
}
