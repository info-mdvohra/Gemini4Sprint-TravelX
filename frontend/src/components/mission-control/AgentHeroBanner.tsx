"use client";

import {
  CheckCircle,
  Cpu,
  PauseCircle,
  ShieldCheck,
  Sparkle,
  SpinnerGap,
} from "@phosphor-icons/react";
import { AgentMode, AgentRun } from "@/lib/api";

const MODES: Array<{ id: AgentMode; label: string; desc: string }> = [
  { id: "ASSIST", label: "Assist", desc: "Read-only checks" },
  { id: "COPILOT", label: "Co-Pilot", desc: "Pauses at human gates" },
  { id: "AUTOPILOT", label: "Autopilot", desc: "End-to-end auto" },
];

const QUICK_GOALS = [
  {
    label: "Pre-Flight Audit",
    mode: "COPILOT" as AgentMode,
    goal: "Check trip status, verify ENG flight cap policy, validate passport 6-month buffer, inspect transit-safe flights, and pause for human approval.",
  },
  {
    label: "Exception Check",
    mode: "ASSIST" as AgentMode,
    goal: "Check policy caps, transit-safe flights, and draft an exception justification memo for any variance.",
  },
  {
    label: "Midnight Rescue",
    mode: "AUTOPILOT" as AgentMode,
    goal: "Handle midnight flight cancellation disruption rescue, rebook BA-117, extend hotel and Forex window.",
  },
  {
    label: "Closeout & Sweep",
    mode: "AUTOPILOT" as AgentMode,
    goal: "Reconcile all expense receipts via OCR, verify MCC guardrails, and sweep unused Forex balance.",
  },
];

interface AgentHeroBannerProps {
  tripCode: string;
  route: string;
  progressPct: number;
  currentStage: number;
  agentGoal: string;
  agentMode: AgentMode;
  agentRunning: boolean;
  activeRun: AgentRun | null;
  onGoalChange: (v: string) => void;
  onModeChange: (m: AgentMode) => void;
  onRun: () => void;
  onOpenXray: () => void;
}

export function AgentHeroBanner({
  tripCode,
  route,
  progressPct,
  currentStage,
  agentGoal,
  agentMode,
  agentRunning,
  activeRun,
  onGoalChange,
  onModeChange,
  onRun,
  onOpenXray,
}: AgentHeroBannerProps) {
  const statusLabel = agentRunning
    ? "Streaming Live"
    : activeRun?.status === "PAUSED_HITL"
    ? "Paused · Human Gate"
    : activeRun?.status === "COMPLETED"
    ? "Run Completed"
    : "Ready";

  const statusTone = agentRunning
    ? "text-cyan-200 border-cyan-400/40 bg-cyan-500/15"
    : activeRun?.status === "PAUSED_HITL"
    ? "text-amber-200 border-amber-400/40 bg-amber-500/15"
    : activeRun?.status === "COMPLETED"
    ? "text-emerald-200 border-emerald-400/40 bg-emerald-500/15"
    : "text-slate-200 border-white/15 bg-white/5";

  return (
    <section className="relative overflow-hidden rounded-3xl border border-cyan-400/25 bg-gradient-to-br from-indigo-950/70 via-[#0b1226]/90 to-cyan-950/50 p-5 shadow-2xl shadow-cyan-500/10 backdrop-blur-2xl sm:p-6">
      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-cyan-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl"
      />

      <div className="relative flex flex-col gap-5">
        {/* Top Row: Live Status + Headline + Mode Toggle */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-200">
                <span className="agent-pulse-dot h-2 w-2 rounded-full bg-cyan-400" />
                AgentX Online · gemini-3.8-flash
              </span>
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${statusTone}`}>
                {agentRunning ? (
                  <SpinnerGap size={11} className="animate-spin" />
                ) : activeRun?.status === "PAUSED_HITL" ? (
                  <PauseCircle size={11} weight="fill" />
                ) : activeRun?.status === "COMPLETED" ? (
                  <CheckCircle size={11} weight="fill" />
                ) : (
                  <ShieldCheck size={11} />
                )}
                {statusLabel}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                Active trip: <strong className="text-slate-200">{tripCode}</strong> ({route})
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Your Autonomous Corporate Travel Agent
            </h1>
            <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
              Tell AgentX your goal in plain English — it plans, checks Policy RAG &amp; passport rules, pauses for human approval when needed, books transit-safe flights, manages Forex, and rescues cancellations.
            </p>
          </div>

          {/* Autonomy Mode Toggle */}
          <div className="flex flex-col items-start gap-1.5 lg:items-end">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Autonomy Mode
            </span>
            <div
              role="group"
              aria-label="Hero agent autonomy mode"
              className="inline-flex rounded-xl border border-white/12 bg-black/40 p-1"
            >
              {MODES.map((m) => {
                const active = agentMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={agentRunning}
                    onClick={() => onModeChange(m.id)}
                    title={m.desc}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-gradient-to-r from-indigo-500 to-cyan-500 text-white shadow-md shadow-cyan-500/20"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center Command Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRun();
          }}
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Sparkle
              size={16}
              weight="fill"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-cyan-300"
              aria-hidden="true"
            />
            <input
              type="text"
              value={agentGoal}
              onChange={(e) => onGoalChange(e.target.value)}
              placeholder="Give AgentX a goal (e.g., Audit policy, check passport, hold BA118, pause for VP approval)..."
              aria-label="Agent goal command input"
              className="w-full rounded-2xl border border-white/15 bg-black/45 py-3 pl-10 pr-4 text-xs text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30 sm:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={agentRunning}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-400 px-6 py-3 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:brightness-110 disabled:opacity-60 sm:text-sm"
          >
            {agentRunning ? (
              <SpinnerGap size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Sparkle size={16} weight="fill" aria-hidden="true" />
            )}
            {agentRunning ? "Running Agent…" : "Run Agent"}
          </button>
        </form>

        {/* Scenario Chips + Live 4-KPI Agent Strip */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] text-slate-400">Try:</span>
            {QUICK_GOALS.map((g) => (
              <button
                key={g.label}
                type="button"
                disabled={agentRunning}
                onClick={() => {
                  onModeChange(g.mode);
                  onGoalChange(g.goal);
                }}
                className="rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-slate-200 transition hover:border-cyan-400/45 hover:bg-cyan-500/15 hover:text-cyan-100 disabled:opacity-50"
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 font-mono">
              <span className="text-slate-400">Tools </span>
              <strong className="text-white tabular-nums">{activeRun?.steps.length ?? 12}</strong>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 font-mono">
              <span className="text-slate-400">Stage </span>
              <strong className="text-cyan-300 tabular-nums">
                {currentStage}/8 ({progressPct}%)
              </strong>
            </div>
            <button
              type="button"
              onClick={onOpenXray}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-3 py-1.5 font-mono text-indigo-200 transition hover:bg-indigo-500/25"
            >
              <Cpu size={13} aria-hidden="true" />
              <span>Inspect Traces</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
