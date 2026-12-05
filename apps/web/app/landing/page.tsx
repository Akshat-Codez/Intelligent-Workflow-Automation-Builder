"use client";

import Link from "next/link";
import { Activity, ArrowRight, BookOpen, CalendarDays, ClipboardList, Layers3, ShieldCheck } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { LampToggle } from "../../features/lamp-toggle";
import { BlurSettle, CapabilityFan, GlyphHeadline } from "../../features/leaveos-motion";
import { useThemePreference } from "../../features/use-theme";
import { availability, demoRequests, demoToday, projection, scenarios, teams } from "../../lib/demo";

const capabilities = [
  {
    title: "Leave request inbox",
    description: "Review pending requests, search by employee or team, approve or reject in one click, and submit new requests.",
    href: "/#requests",
    tag: "Inbox",
    icon: ClipboardList,
    tone: "mint",
  },
  {
    title: "Team availability calendar",
    description: "Inspect daily headcount across Product Design, Engineering, and Operations with below-target indicators.",
    href: "/#calendar",
    tag: "Schedule",
    icon: CalendarDays,
    tone: "blue",
  },
  {
    title: "Workforce twin simulator",
    description: "Test pending leave requests and minimum staffing thresholds against projected coverage before approving.",
    href: "/#simulator",
    tag: "What-if",
    icon: Activity,
    tone: "amber",
  },
  {
    title: "Policy library",
    description: "Reference leave guidance alongside demo decisions saved in browser storage with one-click reset.",
    href: "/#policies",
    tag: "Guidance",
    icon: BookOpen,
    tone: "lavender",
  },
] as const;

export default function LandingPage() {
  const { theme, mounted, toggleTheme } = useThemePreference();
  const availableToday = projection(demoToday, demoRequests);
  const pendingCount = demoRequests.filter(r => r.status === "Pending").length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="public-shell" data-theme={mounted ? theme : undefined}>
        <a className="skip-link" href="#landing-main">Skip to content</a>
        <header className="public-header">
          <div className="public-container public-header-inner">
            <Link className="brand" href="/landing">
              <span className="brand-mark"><Layers3 size={20} strokeWidth={2.4} /></span>
              <span>Leave<span className="brand-accent">OS</span></span>
            </Link>
            <nav className="public-nav" aria-label="Landing navigation">
              <a href="#preview">Coverage preview</a>
              <a href="#capabilities">Capabilities</a>
              <Link href="/">Workspace</Link>
            </nav>
            <div className="public-actions">
              <LampToggle theme={theme} onToggle={toggleTheme} />
              <Link className="button button-white" href="/login">Sign in</Link>
              <Link className="button button-primary" href="/">Open workspace <ArrowRight size={15} /></Link>
            </div>
          </div>
        </header>

        <main id="landing-main">
          <section className="public-container landing-hero">
            <div>
              <span className="landing-kicker"><ShieldCheck size={14} aria-hidden="true" /> Workforce operations</span>
              <GlyphHeadline text="Intelligent absence. Seamless operations." speedMs={20} />
              <BlurSettle delay={0.14}>
                <p className="landing-lead">
                  LeaveOS connects employee leave requests directly with team staffing targets so managers can spot coverage gaps before approving time off.
                </p>
              </BlurSettle>
              <BlurSettle delay={0.2}>
                <div className="landing-cta">
                  <Link className="button button-primary" href="/">Open demo workspace <ArrowRight size={16} /></Link>
                  <Link className="button button-white" href="/login">Sign in</Link>
                </div>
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
              <div className="preview-head">
                <div>
                  <strong>Northstar Studio coverage</strong>
                  <div className="muted">25 June 2026 snapshot</div>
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
              <div className="preview-metrics">
                <div className="preview-stat">
                  <small>Available today</small>
                  <strong>{availableToday} / 48</strong>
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
              <div className="team-bars">
                {teams.map((team, index) => {
                  const count = availability(team, demoToday, demoRequests);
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
          </section>

          <section id="capabilities" className="landing-section">
            <div className="public-container">
              <div className="landing-section-head">
                <BlurSettle>
                  <h2>Built for day-to-day staffing decisions</h2>
                  <p>Every view in the LeaveOS workspace operates on the same team roster, leave requests, and minimum coverage targets.</p>
                </BlurSettle>
              </div>
              <CapabilityFan items={capabilities} />
            </div>
          </section>
        </main>

        <footer className="public-footer">
          <div className="public-container public-footer-inner">
            <span>LeaveOS · Northstar Studio demo workspace</span>
            <div className="public-footer-links">
              <Link href="/">Workspace</Link>
              <Link href="/#requests">Leave requests</Link>
              <Link href="/#simulator">Workforce twin</Link>
              <Link href="/login">Sign in</Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
