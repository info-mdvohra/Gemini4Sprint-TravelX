"use client";

import { useState } from "react";
import {
  CaretDown,
  CaretRight,
  CheckCircle,
  ClockCounterClockwise,
  PauseCircle,
  ShieldWarning,
  Sparkle,
  SpinnerGap,
  WarningCircle,
} from "@phosphor-icons/react";
import { AgentMode, AgentRun, AgentRunStep } from "@/lib/api";

const MODES: Array<{ id: AgentMode; label: string; hint: string }> = [
  { id: "ASSIST", label: "Assist", hint: "Read-only checks" },
  { id: "COPILOT", label: "Co-Pilot", hint: "Pauses at HITL gates" },
  { id: "AUTOPILOT", label: "Autopilot", hint: "End-to-end auto" },
];

const SCENARIOS = [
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

function renderFormattedInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("**") && tok.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-white">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("`") && tok.endsWith("`")) {
      return (
        <code
          key={i}
          className="rounded bg-white/10 px-1 py-0.5 font-mono text-[10px] text-cyan-200"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{tok}</span>;
  });
}

function FormattedSummary({ text }: { text: string }) {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="space-y-1.5 text-[11px] leading-relaxed text-slate-200">
      {lines.map((line, idx) => {
        if (line.startsWith("#")) {
          const clean = line.replace(/^#+\s*/, "");
          return (
            <div key={idx} className="pt-1 font-semibold text-cyan-200">
              {renderFormattedInline(clean)}
            </div>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-400" />
              <span>{renderFormattedInline(line.slice(2))}</span>
            </div>
          );
        }
        const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pt-0.5">
              <span className="shrink-0 font-mono text-[10px] font-semibold text-cyan-300">
                {numMatch[1]}.
              </span>
              <span>{renderFormattedInline(numMatch[2])}</span>
            </div>
          );
        }
        return <p key={idx}>{renderFormattedInline(line)}</p>;
      })}
    </div>
  );
}

interface AgentAutopilotCardProps {
  agentGoal: string;
  agentMode: AgentMode;
  agentRunning: boolean;
  activeRun: AgentRun | null;
  runHistory: AgentRun[];
  liveSteps: AgentRunStep[];
  onGoalChange: (val: string) => void;
  onModeChange: (mode: AgentMode) => void;
  onRun: () => void;
  onSelectRun: (run: AgentRun) => void;
  onResumeDecision: (runId: number, decision: "APPROVED" | "REJECTED") => void;
}

export function AgentAutopilotCard({
  agentGoal,
  agentMode,
  agentRunning,
  activeRun,
  runHistory,
  liveSteps,
  onGoalChange,
  onModeChange,
  onRun,
  onSelectRun,
  onResumeDecision,
}: AgentAutopilotCardProps) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const displayedSteps: AgentRunStep[] = agentRunning
    ? liveSteps
    : activeRun?.steps ?? [];

  const maxStepMs = Math.max(
    1,
    ...displayedSteps.map((s) => s.latency_ms || 1)
  );

  return (
    <section className="liquid-glass-elevated rounded-2xl border border-cyan-400/30 p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkle size={18} weight="fill" className="text-cyan-300" aria-hidden="true" />
          <div>
            <h2 className="text-xs font-semibold text-white">Autonomous Agent Autopilot</h2>
            <p className="font-mono text-[10px] text-slate-400">
              Stateful Gemini · Live SSE · Resumable HITL
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {runHistory.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              title="Toggle run history"
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[9px] text-slate-200 transition hover:bg-white/10"
            >
              <ClockCounterClockwise size={11} aria-hidden="true" />
              {runHistory.length}
            </button>
          )}
          <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 font-mono text-[9px] text-cyan-200">
            {agentRunning ? "LIVE" : "AGENTIC"}
          </span>
        </div>
      </div>

      {/* Run History Switcher */}
      {showHistory && runHistory.length > 0 && (
        <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-black/40 p-2">
          {runHistory.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                onSelectRun(r);
                setShowHistory(false);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left font-mono text-[10px] transition ${
                activeRun?.id === r.id
                  ? "bg-cyan-500/20 text-cyan-100 border border-cyan-400/30"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              <span className="truncate">
                #{r.id} · {r.mode} · {r.goal.slice(0, 28)}…
              </span>
              <span className="shrink-0 text-[9px] opacity-80">{r.status}</span>
            </button>
          ))}
        </div>
      )}

      {/* Autonomy Mode Segmented Toggle */}
      <div
        role="group"
        aria-label="Agent autonomy mode"
        className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-black/35 p-1"
      >
        {MODES.map((m) => {
          const active = agentMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              disabled={agentRunning}
              onClick={() => onModeChange(m.id)}
              title={m.hint}
              className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                active
                  ? "bg-gradient-to-r from-indigo-500/80 to-cyan-500/80 text-white shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Quick Scenario Chips */}
      <div className="flex flex-wrap gap-1.5">
        {SCENARIOS.map((sc) => (
          <button
            key={sc.label}
            type="button"
            disabled={agentRunning}
            onClick={() => {
              onModeChange(sc.mode);
              onGoalChange(sc.goal);
            }}
            className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] text-slate-200 transition hover:border-cyan-400/40 hover:bg-cyan-500/10 hover:text-cyan-100 disabled:opacity-50"
          >
            {sc.label}
          </button>
        ))}
      </div>

      {/* Goal Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onRun();
        }}
        className="space-y-2"
      >
        <textarea
          rows={2}
          value={agentGoal}
          onChange={(e) => onGoalChange(e.target.value)}
          aria-label="Autonomous agent goal"
          className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
        />
        <button
          type="submit"
          disabled={agentRunning}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-3 py-2 text-xs font-semibold text-white shadow-lg shadow-cyan-500/15 transition hover:opacity-95 disabled:opacity-60"
        >
          {agentRunning ? (
            <SpinnerGap size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <Sparkle size={14} weight="fill" aria-hidden="true" />
          )}
          {agentRunning ? "Streaming Tool Calls Live…" : "Run Autonomous Agent"}
        </button>
      </form>

      {/* Live / Persisted Step Timeline */}
      {(agentRunning || activeRun) && (
        <div className="space-y-2.5 rounded-xl border border-white/10 bg-black/35 p-3 text-xs">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
            <span className="truncate text-cyan-300">
              {agentRunning ? "live_sse_stream" : activeRun?.provider}
            </span>
            <span className="shrink-0 text-slate-300">
              {displayedSteps.length} tools
              {!agentRunning && activeRun ? ` · ${activeRun.total_latency_ms}ms` : ""}
            </span>
          </div>

          <ol className="space-y-1.5">
            {displayedSteps.map((s, idx) => {
              const isExpanded = expandedIdx === idx;
              const isRunning = s.status === "RUNNING";
              const isPaused = s.status === "PAUSED_HITL";
              const isBlocked = s.status === "BLOCKED" || s.status === "ERROR";
              const pct = Math.min(100, Math.max(8, Math.round(((s.latency_ms || 0) / maxStepMs) * 100)));

              return (
                <li
                  key={`${s.tool}-${idx}`}
                  className="rounded-lg border border-white/10 bg-white/[0.03] p-2"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedIdx(isExpanded ? null : idx)}
                    className="flex w-full items-center justify-between gap-2 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      {isRunning ? (
                        <SpinnerGap size={12} className="shrink-0 animate-spin text-cyan-300" />
                      ) : isPaused ? (
                        <PauseCircle size={12} weight="fill" className="shrink-0 text-amber-300" />
                      ) : isBlocked ? (
                        <WarningCircle size={12} weight="fill" className="shrink-0 text-rose-300" />
                      ) : (
                        <CheckCircle size={12} weight="fill" className="shrink-0 text-emerald-300" />
                      )}
                      <span className="truncate font-mono text-[10px] text-slate-100">
                        {idx + 1}. {s.tool}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 font-mono text-[9px] text-slate-300">
                      <span>{isRunning ? "running…" : `${s.latency_ms}ms`}</span>
                      {s.result &&
                        (isExpanded ? <CaretDown size={10} /> : <CaretRight size={10} />)}
                    </div>
                  </button>
                  {!isRunning && (
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full ${
                          isPaused
                            ? "bg-amber-400"
                            : isBlocked
                            ? "bg-rose-400"
                            : "bg-cyan-400/80"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                  {isExpanded && s.result && (
                    <pre className="mt-2 max-h-28 overflow-auto rounded border border-white/10 bg-black/50 p-1.5 font-mono text-[9px] leading-relaxed text-indigo-100">
                      {JSON.stringify(s.result, null, 2)}
                    </pre>
                  )}
                </li>
              );
            })}
          </ol>

          {/* Actionable HITL Gate */}
          {!agentRunning && activeRun?.status === "PAUSED_HITL" && activeRun.paused_at_gate && (
            <div className="space-y-2 rounded-xl border border-amber-400/40 bg-amber-500/15 p-2.5 text-[10px] text-amber-100">
              <div className="flex items-center gap-1.5 font-semibold">
                <ShieldWarning size={14} weight="fill" className="text-amber-300" />
                <span>Paused at HITL Gate: {activeRun.paused_at_gate.gate_type}</span>
              </div>
              {activeRun.paused_at_gate.reason && (
                <p className="leading-relaxed text-amber-50/90">
                  {activeRun.paused_at_gate.reason}
                </p>
              )}
              <div className="flex gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => onResumeDecision(activeRun.id, "APPROVED")}
                  className="flex-1 rounded-lg bg-emerald-400 px-2.5 py-1.5 text-[10px] font-bold text-slate-950 transition hover:bg-emerald-300"
                >
                  Approve &amp; Resume Agent
                </button>
                <button
                  type="button"
                  onClick={() => onResumeDecision(activeRun.id, "REJECTED")}
                  className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1.5 text-[10px] font-semibold text-rose-100 transition hover:bg-rose-500/30"
                >
                  Reject
                </button>
              </div>
            </div>
          )}

          {/* Formatted Executive Summary */}
          {!agentRunning && activeRun?.summary && (
            <div className="border-t border-white/10 pt-2">
              <FormattedSummary text={activeRun.summary} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
