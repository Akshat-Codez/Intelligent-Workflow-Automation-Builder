"use client";

import Link from "next/link";
import { Activity, ArrowRight, BookOpen, CalendarDays, ClipboardList, Layers3, ShieldCheck } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { availability, demoRequests, demoToday, projection, scenarios, teams } from "../../lib/demo";

const capabilities = [
  {
    title: "Leave request inbox",
    description: "Review pending requests, search by employee or team, approve or reject in one click, and submit new requests with weekday validation.",
    icon: ClipboardList,
    tone: "mint",
  },
  {
    title: "Team availability calendar",
    description: "Inspect daily headcount across Product Design, Engineering, and Operations with explicit below-target indicators.",
    icon: CalendarDays,
    tone: "blue",
  },
  {
    title: "Workforce twin simulator",
    description: "Test pending leave requests and minimum staffing thresholds against projected coverage before approving time off.",
    icon: Activity,
    tone: "amber",
  },
  {
    title: "Policy library & local persistence",
    description: "Reference leave guidance alongside demo decisions saved in browser storage, with one-click reset to the June 2026 baseline.",
    icon: BookOpen,
    tone: "lavender",
  },
] as const;

export default function LandingPage() {
  const availableToday = projection(demoToday, demoRequests);
  const pendingCount = demoRequests.filter(r => r.status === "Pending").length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="public-shell">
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
              <Link className="button button-white" href="/login">Sign in</Link>
              <Link className="button button-primary" href="/">Open workspace <ArrowRight size={15} /></Link>
            </div>
          </div>
        </header>

        <main id="landing-main">
          <section className="public-container landing-hero">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="landing-kicker"><ShieldCheck size={14} aria-hidden="true" /> Workforce operations</span>
              <h1>Intelligent absence. Seamless operations.</h1>
              <p className="landing-lead">
                LeaveOS connects employee leave requests directly with team staffing targets so managers can spot coverage gaps before approving time off.
              </p>
              <div className="landing-cta">
                <Link className="button button-primary" href="/">Open demo workspace <ArrowRight size={16} /></Link>
                <Link className="button button-white" href="/login">Sign in</Link>
              </div>
            </motion.div>

            <motion.aside
              id="preview"
              className="landing-preview"
              aria-label="Sample workforce coverage preview"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="preview-head">
                <div>
                  <strong>Northstar Studio coverage</strong>
                  <div className="muted">25 June 2026 snapshot</div>
                </div>
                <span className="preview-pill">Sample demo data</span>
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
                          transition={{ duration: 0.45, delay: 0.16 + index * 0.06, ease: [0.22, 1, 0.36, 1] }}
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
                <h2>Built for day-to-day staffing decisions</h2>
                <p>Every view in the LeaveOS workspace operates on the same team roster, leave requests, and minimum coverage targets.</p>
              </div>
              <div className="cap-grid">
                {capabilities.map(({ title, description, icon: Icon, tone }) => (
                  <article className="cap-card" key={title}>
                    <span className={`tile-icon ${tone}`}><Icon size={18} strokeWidth={1.8} /></span>
                    <div>
                      <h3>{title}</h3>
                      <p>{description}</p>
                    </div>
                  </article>
                ))}
              </div>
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
