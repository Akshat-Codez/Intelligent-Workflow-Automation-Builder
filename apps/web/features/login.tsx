"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers3,
  Lock,
  User,
} from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { getSupabaseBrowserClient } from "../lib/supabase";
import { LampToggle } from "./lamp-toggle";
import { BlurSettle, GlyphHeadline } from "./leaveos-motion";
import { useThemePreference } from "./use-theme";

export type PortalChoice = "personal" | "enterprise";
export const PORTAL_STORAGE_KEY = "leaveos-portal";

export function LoginView({
  onSuccess,
}: {
  onSuccess?: (session: Session, portal: PortalChoice) => void;
}) {
  const { theme, toggleTheme } = useThemePreference();
  const [portal, setPortal] = useState<PortalChoice>("personal");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [error, setError] = useState("");

  const demoEmail = process.env.NEXT_PUBLIC_DEMO_EMAIL?.trim() ?? "";
  const demoPassword = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "";
  const hasDemoCredentials = demoEmail.length > 0 && demoPassword.length > 0;

  async function signInWithCredentials(
    targetEmail: string,
    targetPassword: string,
    targetPortal: PortalChoice
  ) {
    const supabase = getSupabaseBrowserClient();
    const { data, error: signInError } =
      await supabase.auth.signInWithPassword({
        email: targetEmail,
        password: targetPassword,
      });

    if (signInError || !data.session || !data.user) {
      setError(signInError?.message ?? "Invalid email or password.");
      return;
    }

    const isEnterprise = data.user.app_metadata?.role === "enterprise";
    if (targetPortal === "enterprise" && !isEnterprise) {
      await supabase.auth.signOut();
      setError(
        "This account does not have Business / Enterprise access. Please sign in under Personal."
      );
      return;
    }

    try {
      sessionStorage.setItem(PORTAL_STORAGE_KEY, targetPortal);
    } catch {
      // Ignore storage restrictions
    }

    if (onSuccess) {
      onSuccess(data.session, targetPortal);
    } else {
      window.location.href = "/";
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid work email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      await signInWithCredentials(trimmedEmail, password, portal);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to sign in right now."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin() {
    if (!hasDemoCredentials) {
      return;
    }
    setError("");
    setPortal("enterprise");
    setDemoSubmitting(true);
    try {
      await signInWithCredentials(demoEmail, demoPassword, "enterprise");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to sign in to demo account."
      );
    } finally {
      setDemoSubmitting(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="public-shell" data-theme={theme}>
        <a className="skip-link" href="#login-form">
          Skip to sign-in form
        </a>
        <header className="public-header">
          <div className="public-container public-header-inner">
            <Link className="brand" href="/landing">
              <span className="brand-mark">
                <Layers3 size={20} strokeWidth={2.4} />
              </span>
              <span>
                Leave<span className="brand-accent">OS</span>
              </span>
            </Link>
            <div className="public-actions">
              <LampToggle theme={theme} onToggle={toggleTheme} />
              <Link className="button button-white" href="/landing">
                Product overview
              </Link>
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
                <span className="landing-kicker">
                  <Lock size={13} aria-hidden="true" /> Workspace access
                </span>
                <GlyphHeadline text="Sign in to LeaveOS" speedMs={22} />
                <BlurSettle delay={0.1}>
                  <p>
                    Connect leave approvals with live team coverage, workflow
                    automation, and deterministic audit history.
                  </p>
                </BlurSettle>
              </div>
              <ul className="auth-list">
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" /> Personal portal
                  for submitting and tracking your requests
                </li>
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" /> Business /
                  Enterprise portal for workflows, approvals, and Automation
                  studio
                </li>
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" /> Role-verified
                  access via Supabase Auth
                </li>
              </ul>
            </section>

            <form
              id="login-form"
              className="auth-card"
              onSubmit={handleSubmit}
              noValidate
            >
              <div>
                <h2>Account sign in</h2>
                <p className="muted">
                  Choose your portal and enter your issued credentials.
                </p>
              </div>

              <div
                className="portal-toggle"
                role="group"
                aria-label="Account portal"
              >
                <button
                  type="button"
                  className={`portal-option ${portal === "personal" ? "is-active" : ""}`}
                  aria-pressed={portal === "personal"}
                  onClick={() => {
                    setPortal("personal");
                    setError("");
                  }}
                >
                  <User size={17} />
                  <span>
                    <strong>Personal</strong>
                    <small>Submit &amp; track your requests</small>
                  </span>
                </button>

                <button
                  type="button"
                  className={`portal-option ${portal === "enterprise" ? "is-active" : ""}`}
                  aria-pressed={portal === "enterprise"}
                  onClick={() => {
                    setPortal("enterprise");
                    setError("");
                  }}
                >
                  <Building2 size={17} />
                  <span>
                    <strong>Business / Enterprise</strong>
                    <small>Workflows, approvals &amp; studio</small>
                  </span>
                </button>
              </div>

              {error && (
                <div className="auth-alert error" role="alert">
                  <strong>Sign-in error</strong>
                  <span>{error}</span>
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
                  onChange={(e) => setEmail(e.target.value)}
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
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <button
                className="button button-primary"
                type="submit"
                disabled={submitting || demoSubmitting}
              >
                {submitting ? "Signing in..." : "Sign in"}
              </button>

              {hasDemoCredentials && (
                <button
                  className="button button-white"
                  type="button"
                  disabled={submitting || demoSubmitting}
                  onClick={handleDemoLogin}
                >
                  {demoSubmitting ? "Signing in to demo..." : "Demo Login"}
                </button>
              )}
            </form>
          </motion.div>
        </main>

        <footer className="public-footer">
          <div className="public-container public-footer-inner">
            <span>LeaveOS · Workforce operations</span>
            <div className="public-footer-links">
              <Link href="/landing">Product overview</Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
