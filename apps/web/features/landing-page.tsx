"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, ArrowDown, ArrowRight, BookOpen, CalendarDays, ClipboardList, Layers3, ShieldCheck } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { LampToggle } from "./lamp-toggle";
import {
  CredibilitySection,
  HeroArchitecturalBackdrop,
  HeroCoverageSparkline,
  InteractiveCoverageDemo,
  LandingFaqSection,
  LandingScrollProgress,
  OperationalLedgerSection,
  OverlapMatrixSection,
  ProblemEditorialSection,
  StaircaseScheduleBand,
  WorkflowScrollSection,
} from "./landing-showcase";
import {
  AsteriskMark,
  BlurSettle,
  CapabilityFan,
  ExhaleWordmark,
  GlyphHeadline,
  MarqueeBand,
  SteppedHeading,
  type MarqueeItem,
} from "./leaveos-motion";
import { useThemePreference } from "./use-theme";
import { availability, demoRequests, demoToday, projection, scenarios, teams } from "../lib/demo";

const capabilities = [
  {
    title: "Leave request inbox",
    description: "Review pending requests, search by employee or team, approve or reject in one click, and submit new requests.",
    href: "/workspace#requests",
    tag: "Inbox",
    icon: ClipboardList,
    tone: "mint",
  },
  {
    title: "Team availability calendar",
    description: "Inspect daily headcount across Product Design, Engineering, and Operations with below-target indicators.",
    href: "/workspace#calendar",
    tag: "Schedule",
    icon: CalendarDays,
    tone: "blue",
  },
  {
    title: "Workforce twin simulator",
    description: "Test pending leave requests and minimum staffing thresholds against projected coverage before approving.",
    href: "/workspace#simulator",
    tag: "What-if",
    icon: Activity,
    tone: "amber",
  },
  {
    title: "Policy library",
    description: "Reference leave guidance alongside demo decisions saved in browser storage with one-click reset.",
    href: "/workspace#policies",
    tag: "Guidance",
    icon: BookOpen,
    tone: "lavender",
  },
] as const;

const marqueeSignals: readonly MarqueeItem[] = [
  { quote: "“23 Jun design overlap caught before approval.”", meta: "8 / 12 projected" },
  { quote: "“48 staff across 3 teams tracked deterministically.”", meta: "June 2026 model" },
  { quote: "“Operations gap flagged on 25 Jun automatically.”", meta: "min 9 required" },
  { quote: "“Instant calendar sync across browser views.”", meta: "Reversible demo" },
];

type PreviewDate = "2026-06-18" | "2026-06-23" | "2026-06-25";

const previewLabels: Record<PreviewDate, { short: string; caption: string }> = {
  "2026-06-18": { short: "18 Jun", caption: "18 June 2026 baseline" },
  "2026-06-23": { short: "23 Jun", caption: "23 June 2026 coverage gap" },
  "2026-06-25": { short: "25 Jun", caption: "25 June 2026 snapshot" },
};

export function LandingPageView() {
  const { theme, mounted, toggleTheme } = useThemePreference();
  const [previewDate, setPreviewDate] = useState<PreviewDate>(demoToday);
  const availableOnPreview = projection(previewDate, demoRequests);
  const pendingCount = demoRequests.filter(r => r.status === "Pending").length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="public-shell" data-theme={mounted ? theme : undefined}>
        <a className="skip-link" href="#landing-main">Skip to content</a>
        <header className="public-header">
          <div className="public-container public-header-inner">
            <Link className="brand" href="/">
              <span className="brand-mark"><Layers3 size={20} strokeWidth={2.4} /></span>
              <span>Leave<span className="brand-accent">OS</span></span>
            </Link>
            <nav className="public-nav" aria-label="Landing navigation">
              <a href="#problem">Overview</a>
              <a href="#interactive-demo">Interactive twin</a>
              <a href="#workflow">Workflow</a>
              <a href="#capabilities">Capabilities</a>
              <a href="#faq">FAQ</a>
            </nav>
            <div className="public-actions">
              <LampToggle theme={theme} onToggle={toggleTheme} />
              <Link className="button button-white" href="/login">Sign in</Link>
              <Link className="button button-primary" href="/workspace">Open workspace <ArrowRight size={15} /></Link>
            </div>
          </div>
          <LandingScrollProgress />
        </header>

        <main id="landing-main">
          <section className="landing-hero-stage">
            <HeroArchitecturalBackdrop />
            <div className="public-container landing-hero-frame">
              <div className="landing-hero">
                <div className="hero-editorial-col">
                  <span className="landing-kicker">
                    <ShieldCheck size={14} aria-hidden="true" />
                    Workforce operations · Northstar Studio
                    <AsteriskMark spin className="workspace-header-ast" />
                  </span>
                  <GlyphHeadline
                    text="Intelligent absence. Seamless operations."
                    speedMs={20}
                    accentWord="Seamless"
                    className="hero-display-headline"
                  />
                  <BlurSettle delay={0.14}>
                    <p className="landing-lead">
                      LeaveOS connects employee leave requests directly with team staffing targets so managers spot coverage gaps before approving time off.
                    </p>
                  </BlurSettle>
                  <BlurSettle delay={0.2}>
                    <div className="landing-cta">
                      <Link className="button button-primary" href="/workspace">Open demo workspace <ArrowRight size={16} /></Link>
                      <Link className="button button-white" href="/login">Sign in</Link>
                    </div>
                    <a href="#problem" className="hero-scroll-cue">
                      <span>Scroll to explore the workflow</span>
                      <ArrowDown size={14} aria-hidden="true" />
                    </a>
                  </BlurSettle>
                </div>

                <motion.aside
                  id="preview"
                  className="landing-preview"
                  aria-label="Sample workforce coverage preview"
                  initial={{ opacity: 0, y: 14, rotate: 1.5 }}
                  animate={{ opacity: 1, y: 0, rotate: 0 }}
                  transition={{ duration: 0.36, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="preview-head-stacked">
                    <div className="preview-title-row">
                      <div>
                        <strong>Northstar Studio coverage</strong>
                        <div className="muted">{previewLabels[previewDate].caption}</div>
                      </div>
                      <motion.span
                        className="status-sticker"
                        initial={{ opacity: 0, scale: 0.7, rotate: -10 }}
                        animate={{ opacity: 1, scale: 1, rotate: -2 }}
                        transition={{ type: "spring", stiffness: 380, damping: 22, delay: 0.35 }}
                      >
                        Sample demo data
                      </motion.span>
                    </div>
                    <div className="segmented preview-date-tabs" aria-label="Preview snapshot date">
                      {(Object.keys(previewLabels) as PreviewDate[]).map((dateKey) => (
                        <button
                          key={dateKey}
                          type="button"
                          aria-pressed={previewDate === dateKey}
                          onClick={() => setPreviewDate(dateKey)}
                        >
                          {previewLabels[dateKey].short}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="preview-metrics">
                    <div className="preview-stat">
                      <small>Available ({previewLabels[previewDate].short})</small>
                      <strong>{availableOnPreview} / 48</strong>
                    </div>
                    <div className="preview-stat">
                      <small>Pending review</small>
                      <strong>{pendingCount}</strong>
                    </div>
                    <div className="preview-stat">
                      <small>Teams tracked</small>
                      <strong>{teams.length}</strong>
                    </div>
                  </div>

                  <HeroCoverageSparkline selectedDate={previewDate} />

                  <div className="team-bars">
                    {teams.map((team, index) => {
                      const count = availability(team, previewDate, demoRequests);
                      const { headcount, minimum } = scenarios[team];
                      const state = count < minimum ? "low" : count === minimum ? "near" : "";
                      return (
                        <div className="team-bar-row" key={team}>
                          <div className="team-bar-meta">
                            <strong>{team}</strong>
                            <span>{state === "low" ? "Below target · " : state === "near" ? "At target · " : ""}{count}/{headcount} (min {minimum})</span>
                          </div>
                          <div className="team-bar-track">
                            <motion.span
                              className={`team-bar-fill ${state}`}
                              style={{ width: `${Math.round(count / headcount * 100)}%` }}
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{ duration: 0.45, delay: 0.18 + index * 0.06, ease: [0.22, 1, 0.36, 1] }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.aside>
              </div>

              <div className="hero-telemetry-ledger" aria-label="Workspace architecture summary">
                <div className="hero-telemetry-cell"><span>01</span> Deterministic coverage engine</div>
                <div className="hero-telemetry-cell"><span>02</span> 48-person June 2026 model</div>
                <div className="hero-telemetry-cell"><span>03</span> Human-in-the-loop approvals</div>
                <div className="hero-telemetry-cell"><span>04</span> Ivory &amp; Obsidian Champagne</div>
              </div>
            </div>
          </section>

          <MarqueeBand items={marqueeSignals} />

          <ProblemEditorialSection />
          <OverlapMatrixSection />
          <InteractiveCoverageDemo />
          <OperationalLedgerSection />
          <WorkflowScrollSection />

          <section id="capabilities" className="landing-section">
            <div className="public-container">
              <div className="landing-section-head">
                <BlurSettle>
                  <div className="chapter-kicker">
                    <span className="chapter-num">04</span>
                    <span>Workspace capabilities</span>
                  </div>
                  <SteppedHeading lines={["Built for day-to-day", "staffing decisions"]} as="h2" accentLast />
                  <p>Every view in the LeaveOS workspace operates on the same team roster, leave requests, and minimum coverage targets.</p>
                </BlurSettle>
              </div>
              <CapabilityFan items={capabilities} />
            </div>
          </section>

          <StaircaseScheduleBand />
          <CredibilitySection />
          <LandingFaqSection />

          <section className="landing-section cta-band">
            <div className="public-container cta-card">
              <div>
                <div className="chapter-kicker">
                  <span className="chapter-num">07</span>
                  <span>Ready to explore</span>
                </div>
                <h2 className="editorial-heading">Inspect leave requests with full staffing context.</h2>
                <p className="editorial-body">
                  Step into the Northstar Studio demo workspace to approve requests, inspect the team
                  calendar, and test scenarios in the Workforce Twin.
                </p>
              </div>
              <div className="landing-cta">
                <Link className="button button-primary" href="/workspace">Open demo workspace <ArrowRight size={16} /></Link>
                <Link className="button button-white" href="/login">Sign in</Link>
              </div>
            </div>
          </section>
        </main>

        <footer className="public-footer">
          <div className="public-container">
            <ExhaleWordmark text="LeaveOS" />
            <div className="footer-ledger-cols">
              <div className="footer-ledger-col">
                <h3>Studio model</h3>
                <span>Northstar Studio · 48 staff</span>
                <span>June 2026 operational snapshot</span>
              </div>
              <div className="footer-ledger-col">
                <h3>Workspace</h3>
                <Link href="/workspace">Overview dashboard</Link>
                <Link href="/workspace#requests">Leave requests</Link>
              </div>
              <div className="footer-ledger-col">
                <h3>Simulation</h3>
                <Link href="/workspace#simulator">Workforce twin</Link>
                <Link href="/workspace#calendar">Team calendar</Link>
              </div>
              <div className="footer-ledger-col">
                <h3>Access</h3>
                <Link href="/login">Sign in</Link>
                <Link href="/workspace#policies">Policy library</Link>
              </div>
            </div>
            <div className="public-footer-inner">
              <span>LeaveOS · Northstar Studio demo workspace</span>
              <div className="public-footer-links">
                <Link href="/workspace">Workspace</Link>
                <Link href="/workspace#requests">Leave requests</Link>
                <Link href="/workspace#simulator">Workforce twin</Link>
                <Link href="/login">Sign in</Link>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
