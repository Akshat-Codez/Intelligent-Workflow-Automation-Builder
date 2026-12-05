"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Layers3, Lock } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { LampToggle } from "../../features/lamp-toggle";
import { BlurSettle, GlyphHeadline } from "../../features/leaveos-motion";
import { useThemePreference } from "../../features/use-theme";

export default function LoginPage() {
  const { theme, mounted, toggleTheme } = useThemePreference();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid work email address.");
      return;
    }
    if (password.length < 8) {
      setError("Enter a password of at least 8 characters.");
      return;
    }

    setSubmitting(true);
    window.setTimeout(() => {
      setSubmitting(false);
      setNotice(
        "Production authentication is not yet enabled in this LeaveOS demo build. Open the demo workspace to explore Northstar Studio with local browser state."
      );
    }, 250);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="public-shell" data-theme={mounted ? theme : undefined}>
        <a className="skip-link" href="#login-form">Skip to sign-in form</a>
        <header className="public-header">
          <div className="public-container public-header-inner">
            <Link className="brand" href="/">
              <span className="brand-mark"><Layers3 size={20} strokeWidth={2.4} /></span>
              <span>Leave<span className="brand-accent">OS</span></span>
            </Link>
            <div className="public-actions">
              <LampToggle theme={theme} onToggle={toggleTheme} />
              <Link className="button button-white" href="/">Product overview</Link>
              <Link className="button button-primary" href="/workspace">Demo workspace <ArrowRight size={15} /></Link>
            </div>
          </div>
        </header>

        <main className="auth-main">
          <motion.div
            className="auth-layout"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <section className="auth-panel" aria-label="Workspace overview">
              <div>
                <span className="landing-kicker"><Lock size={13} aria-hidden="true" /> Workspace access</span>
                <GlyphHeadline text="Sign in to LeaveOS" speedMs={22} />
                <BlurSettle delay={0.1}>
                  <p>
                    Connect leave approvals with live team coverage, staffing targets, and what-if scenario planning.
                  </p>
                </BlurSettle>
              </div>
              <ul className="auth-list">
                <li><CheckCircle2 size={16} aria-hidden="true" /> Review and decide pending leave requests</li>
                <li><CheckCircle2 size={16} aria-hidden="true" /> Monitor team availability against minimum staffing</li>
                <li><CheckCircle2 size={16} aria-hidden="true" /> Simulate coverage impact before approving</li>
              </ul>
            </section>

            <form id="login-form" className="auth-card" onSubmit={handleSubmit} noValidate>
              <div>
                <h2>Account sign in</h2>
                <p className="muted">Enter your work credentials to continue.</p>
              </div>

              {error && (
                <div className="auth-alert error" role="alert">
                  <strong>Check your details</strong>
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="auth-alert info" role="status">
                  <strong>Authentication not configured</strong>
                  <span>{notice}</span>
                  <div>
                    <Link className="text-button" href="/workspace">
                      Continue to demo workspace <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              )}

              <label className="auth-field" htmlFor="login-email">
                Work email
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                />
              </label>

              <label className="auth-field" htmlFor="login-password">
                Password
                <div className="password-wrap">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword(prev => !prev)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <button className="button button-primary" type="submit" disabled={submitting}>
                {submitting ? "Checking..." : "Sign in"}
              </button>

              <div className="muted">
                Want to explore without signing in?{" "}
                <Link className="text-button" href="/workspace">Open demo workspace</Link>
              </div>
            </form>
          </motion.div>
        </main>

        <footer className="public-footer">
          <div className="public-container public-footer-inner">
            <span>LeaveOS · Workforce operations</span>
            <div className="public-footer-links">
              <Link href="/">Product overview</Link>
              <Link href="/workspace">Demo workspace</Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
