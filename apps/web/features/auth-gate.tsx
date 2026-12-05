"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "../lib/supabase";
import {
  LoginView,
  PORTAL_STORAGE_KEY,
  type PortalChoice,
} from "./login";
import { PersonalDashboard } from "./personal-dashboard";
import { Workspace } from "./workspace";

export function AuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [portal, setPortal] = useState<PortalChoice>("personal");
  const [checking, setChecking] = useState(true);
  const [configError, setConfigError] = useState("");

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PORTAL_STORAGE_KEY);
      if (saved === "enterprise" || saved === "personal") {
        setPortal(saved);
      }
    } catch {
      // Ignore storage errors
    }

    let unsubscribe: (() => void) | undefined;
    try {
      const supabase = getSupabaseBrowserClient();

      void supabase.auth.getSession().then(({ data }) => {
        setSession(data.session ?? null);
        setChecking(false);
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        setSession(nextSession);
      });
      unsubscribe = () => subscription.unsubscribe();
    } catch (err) {
      setConfigError(
        err instanceof Error
          ? err.message
          : "Supabase browser configuration is missing."
      );
      setChecking(false);
    }

    return () => {
      unsubscribe?.();
    };
  }, []);

  async function handleLogout() {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    try {
      sessionStorage.removeItem(PORTAL_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setSession(null);
  }

  if (checking) {
    return (
      <div className="login-shell">
        <div className="card loading" role="status">
          Checking session…
        </div>
      </div>
    );
  }

  if (configError) {
    return (
      <div className="login-shell">
        <main className="card login-card">
          <div className="login-head">
            <h1>Configuration required</h1>
            <p>
              Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to{" "}
              <code>apps/web/.env.local</code> and restart the dev server.
            </p>
          </div>
          <p className="warning-banner" role="alert">
            {configError}
          </p>
        </main>
      </div>
    );
  }

  if (!session) {
    return (
      <LoginView
        onSuccess={(nextSession, chosenPortal) => {
          setSession(nextSession);
          setPortal(chosenPortal);
        }}
      />
    );
  }

  const isEnterprise = session.user.app_metadata?.role === "enterprise";
  const effectivePortal: PortalChoice =
    portal === "enterprise" && isEnterprise ? "enterprise" : "personal";
  const userEmail = session.user.email ?? session.user.id;

  if (effectivePortal === "enterprise") {
    return (
      <Workspace
        userEmail={userEmail}
        accessToken={session.access_token}
        onSwitchToPersonal={() => {
          setPortal("personal");
          try {
            sessionStorage.setItem(PORTAL_STORAGE_KEY, "personal");
          } catch {
            // Ignore
          }
        }}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <PersonalDashboard
      userEmail={userEmail}
      accessToken={session.access_token}
      isEnterprise={isEnterprise}
      onSwitchToEnterprise={
        isEnterprise
          ? () => {
              setPortal("enterprise");
              try {
                sessionStorage.setItem(PORTAL_STORAGE_KEY, "enterprise");
              } catch {
                // Ignore
              }
            }
          : undefined
      }
      onLogout={handleLogout}
    />
  );
}

