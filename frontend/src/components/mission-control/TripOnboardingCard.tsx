"use client";

import {
  AirplaneTakeoff,
  ArrowRight,
  CheckCircle,
  ShieldCheck,
  SkipForward,
  Sparkle,
  SpinnerGap,
} from "@phosphor-icons/react";

const EXAMPLES = [
  {
    label: "London AI Workshop",
    prompt:
      "Send Aarav Sharma from BLR to LHR Jan 11–15, 2027 for Client AI Architecture Workshop",
  },
  {
    label: "NYC Client Demo",
    prompt:
      "Send Priya Nair from BLR to JFK Feb 2–6, 2027 for Enterprise Banking AI Demo",
  },
  {
    label: "Singapore Summit",
    prompt:
      "Send Rohan Kapoor from BOM to SIN Mar 10–13, 2027 for APAC Treasury Summit",
  },
];

interface TripOnboardingCardProps {
  prompt: string;
  busy: boolean;
  onPromptChange: (val: string) => void;
  onInitiate: () => void;
  onSkip: () => void;
}

export function TripOnboardingCard({
  prompt,
  busy,
  onPromptChange,
  onInitiate,
  onSkip,
}: TripOnboardingCardProps) {
  return (
    <section
      aria-label="Start Your First Trip"
      className="mx-auto max-w-4xl rounded-3xl border border-cyan-400/25 bg-gradient-to-br from-indigo-950/75 via-[#0b1226]/92 to-cyan-950/55 p-6 shadow-2xl shadow-cyan-500/10 backdrop-blur-2xl sm:p-10"
    >
      <div className="space-y-7">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-3 py-1 font-mono text-[10px] font-semibold text-cyan-200">
              <span className="agent-pulse-dot h-2 w-2 rounded-full bg-cyan-400" />
              Guided Setup · No Trip Started Yet
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
              Initiate Your First Trip with AgentX
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              No trip is auto-started for you. Describe where you need to go below and AgentX will guide the full process — or skip straight to the interactive demo trip anytime.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onSkip}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-white/30 hover:bg-white/10 hover:text-white"
          >
            <SkipForward size={14} aria-hidden="true" />
            Skip for now
          </button>
        </div>

        {/* 3-Step Visual Guide */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-black/30 p-4 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-cyan-300">
              <AirplaneTakeoff size={14} aria-hidden="true" />
              STEP 1 · DESCRIBE
            </div>
            <p className="text-xs leading-relaxed text-slate-200">
              Type who is traveling, route, dates, and meeting purpose in plain English.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/30 p-4 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-indigo-300">
              <ShieldCheck size={14} aria-hidden="true" />
              STEP 2 · AGENT CHECKS
            </div>
            <p className="text-xs leading-relaxed text-slate-200">
              AgentX validates policy caps, passport 6-month buffer, and locks a 24h fare-hold.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/30 p-4 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-emerald-300">
              <CheckCircle size={14} aria-hidden="true" />
              STEP 3 · APPROVE &amp; GO
            </div>
            <p className="text-xs leading-relaxed text-slate-200">
              Review with 1-tap approval, HR NOC packet, Forex card, and disruption rescue.
            </p>
          </div>
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onInitiate();
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <label
              htmlFor="onboard-trip-prompt"
              className="block text-xs font-semibold text-slate-200"
            >
              Describe your trip (editable)
            </label>
            <textarea
              id="onboard-trip-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => onPromptChange(e.target.value)}
              placeholder="Example: Send Aarav Sharma from BLR to LHR Jan 11–15, 2027 for Client AI Workshop"
              className="w-full rounded-2xl border border-white/15 bg-black/45 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] text-slate-400">Quick examples:</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                disabled={busy}
                onClick={() => onPromptChange(ex.prompt)}
                className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-[11px] text-slate-200 transition hover:border-cyan-400/40 hover:bg-cyan-500/15 hover:text-cyan-100"
              >
                {ex.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center">
            <button
              type="submit"
              disabled={busy || !prompt.trim()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-400 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? (
                <SpinnerGap size={17} className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkle size={17} weight="fill" aria-hidden="true" />
              )}
              {busy ? "Initiating Trip…" : "Initiate Trip with AgentX"}
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onSkip}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
            >
              <SkipForward size={16} aria-hidden="true" />
              Skip &amp; Explore Demo (#IS-2027-041)
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
