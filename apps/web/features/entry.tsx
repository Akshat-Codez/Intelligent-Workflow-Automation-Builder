"use client";

import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ComponentTheme } from "./component-theme";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, BriefcaseBusiness, Layers3, UserRound } from "lucide-react";
import { PersonalDashboard } from "./personal";
import { useThemePreference } from "./use-theme";
import { Workspace } from "./workspace";

type Use = "personal" | "business";
type Profile = { use: Use; name: string };
const profileKey = "leaveos-profile-v1";

function readProfile(): Profile | null {
  try {
    const value = JSON.parse(localStorage.getItem(profileKey) ?? "null");
    if ((value?.use === "personal" || value?.use === "business") && typeof value.name === "string" && value.name.trim()) {
      return { use: value.use, name: value.name };
    }
  } catch {
    // An unavailable or invalid browser store leaves setup available.
  }
  return null;
}

export function Brand() {
  return <span className="brand"><span className="brand-mark"><Layers3 size={22} strokeWidth={2.4} /></span><span>Leave<span className="brand-accent">OS</span></span></span>;
}

export function Entry() {
  const { theme } = useThemePreference();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [setup, setSetup] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    setProfile(readProfile());
    setReady(true);
  }, []);

  function open(next: Profile) {
    try {
      localStorage.setItem(profileKey, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
    history.replaceState(null, "", location.pathname + location.search);
    setProfile(next);
    setSetup(false);
  }

  if (!ready) return <main className="entry-loading" role="status">Loading LeaveOS…</main>;
  if (setup || !profile) return <ComponentTheme mode={theme}><Setup initial={profile} onOpen={open} onCancel={profile ? () => setSetup(false) : undefined} /></ComponentTheme>;
  return <>
    {storageError && <p className="setup-storage-warning" role="alert">The browser could not save your workspace choice. It is active for this session.</p>}
    {profile.use === "business"
      ? <Workspace workspaceName={profile.name} onSwitch={() => setSetup(true)} />
      : <ComponentTheme mode={theme}><PersonalDashboard name={profile.name} onSwitch={() => setSetup(true)} /></ComponentTheme>}
  </>;
}

function Setup({ initial, onOpen, onCancel }: { initial: Profile | null; onOpen: (profile: Profile) => void; onCancel?: () => void }) {
  const [use, setUse] = useState<Use | null>(initial?.use ?? null);
  const [step, setStep] = useState(1);
  const [name, setName] = useState(initial?.name ?? "");
  const [error, setError] = useState("");
  const choices = [
    { use: "personal", title: "Personal use", description: "Plan your own time off and keep a record of your dates.", icon: UserRound },
    { use: "business", title: "Business use", description: "Review team requests, check staffing, and plan coverage.", icon: BriefcaseBusiness },
  ] as const;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!use) return;
    if (step === 1) {
      setStep(2);
      return;
    }
    if (!name.trim()) {
      setError("Enter a name to continue.");
      return;
    }
    onOpen({ use, name: name.trim() });
  }

  return <div className="app-shell setup-shell">
    <aside className="setup-rail"><Brand /></aside>
    <main className="setup-main">
      <form onSubmit={submit} className="setup-form">
        <div className="setup-progress" aria-label={`Step ${step} of 2`}>
          <span aria-current={step === 1 ? "step" : undefined}>Workspace type</span><i /><span aria-current={step === 2 ? "step" : undefined}>Workspace details</span>
        </div>
        {step === 1 ? <>
          <h1>How will you use LeaveOS?</h1>
          <fieldset className="setup-choices"><legend className="sr-only">Workspace use</legend>
            {choices.map(({ use: id, title, description, icon: Icon }) => <label className="setup-choice" key={id}>
              <span className="setup-choice-icon"><Icon size={23} strokeWidth={1.6} /></span>
              <span><strong>{title}</strong><small>{description}</small></span>
              <input type="radio" name="use" value={id} checked={use === id} onChange={() => { setUse(id); setName(initial?.use === id ? initial.name : ""); }} />
            </label>)}
          </fieldset>
        </> : <>
          <h1>{use === "personal" ? "Set up your planner" : "Set up your team workspace"}</h1>
          <TextInput label={use === "personal" ? "Your name" : "Workspace name"} value={name}
            onChange={value => { setName(value.slice(0, 60)); setError(""); }}
            placeholder={use === "personal" ? "e.g. Alex Morgan" : "e.g. Northstar Studio"}
            autoComplete={use === "personal" ? "name" : "organization"} width="100%" isRequired hasAutoFocus
            status={error ? { type: "error", message: error } : undefined} />
          <p className="muted">{use === "business" ? "Your workspace starts with sample team data you can explore." : "Your planner starts empty. Entries are saved in this browser."}</p>
        </>}
        <HStack paddingBlockStart={6} gap={2} align="center" justify={step === 2 || onCancel ? "between" : "end"}>
          {step === 2 ? <Button label="Back" icon={<ArrowLeft size={16} />} onClick={() => { setStep(1); setError(""); }} />
            : onCancel && <Button label="Cancel" onClick={onCancel} />}
          <Button variant="primary" label={step === 1 ? "Continue" : "Open dashboard"} isDisabled={!use} type="submit" />
        </HStack>
      </form>
    </main>
  </div>;
}
