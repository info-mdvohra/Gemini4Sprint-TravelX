"use client";

import { useState } from "react";
import { Check, Copy, Cpu, X } from "@phosphor-icons/react";
import { XRayEntry } from "@/lib/api";

interface AgentXRayDrawerProps {
  open: boolean;
  logs: XRayEntry[];
  onClose: () => void;
}

const FILTERS = ["All", "Agent", "RAG", "Vision", "Workflow"] as const;
type FilterKey = (typeof FILTERS)[number];

function matchesFilter(entry: XRayEntry, filter: FilterKey): boolean {
  if (filter === "All") return true;
  const t = entry.tool.toLowerCase();
  if (filter === "Agent") return t.startsWith("agent");
  if (filter === "RAG") return t.includes("rag") || t.includes("policy");
  if (filter === "Vision") return t.includes("vision") || t.includes("ocr");
  return (
    !t.startsWith("agent") &&
    !t.includes("rag") &&
    !t.includes("vision") &&
    !t.includes("ocr")
  );
}

export function AgentXRayDrawer({ open, logs, onClose }: AgentXRayDrawerProps) {
  const [filter, setFilter] = useState<FilterKey>("All");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const filtered = logs.filter((l) => matchesFilter(l, filter));
  const maxLatency = Math.max(1, ...filtered.map((l) => l.latency_ms || 1));

  function handleCopy(entry: XRayEntry) {
    navigator.clipboard?.writeText(JSON.stringify(entry.output_json, null, 2));
    setCopiedId(entry.id);
    window.setTimeout(() => setCopiedId((c) => (c === entry.id ? null : c)), 1500);
  }

  return (
    <aside
      aria-label="AI Agent X-Ray Telemetry Drawer"
      className="fixed inset-y-0 right-0 z-50 flex w-96 max-w-[92vw] flex-col border-l border-white/15 bg-[#070913]/92 backdrop-blur-2xl shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <Cpu size={18} weight="duotone" className="text-cyan-400" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-white">AI Agent X-Ray</h2>
            <p className="font-mono text-[10px] text-slate-400">
              Live SSE Tool &amp; Model Telemetry ({filtered.length})
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close X-Ray drawer"
          className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/10 px-4 py-2.5">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] transition ${
              filter === f
                ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/40"
                : "bg-white/5 text-slate-400 border border-white/10 hover:text-white"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {filtered.length === 0 ? (
          <div className="liquid-glass rounded-xl p-4 text-center text-xs text-slate-400">
            No telemetry matching &ldquo;{filter}&rdquo;. Trigger an action or switch filters.
          </div>
        ) : (
          filtered.map((entry) => {
            const isWarn =
              entry.status === "NEEDS_FIX" ||
              entry.status === "BLOCKED" ||
              entry.status === "RESCUE_READY" ||
              entry.status === "PAUSED_HITL";
            const pct = Math.min(100, Math.max(6, Math.round((entry.latency_ms / maxLatency) * 100)));
            return (
              <div
                key={entry.id}
                className="liquid-glass rounded-xl p-3 space-y-2 border-white/10"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[11px] font-semibold text-cyan-300">
                    {entry.tool}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                        isWarn
                          ? "bg-amber-500/20 text-amber-200 border border-amber-400/30"
                          : "bg-emerald-500/15 text-emerald-200 border border-emerald-400/30"
                      }`}
                    >
                      {entry.latency_ms}ms
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(entry)}
                      title="Copy JSON payload"
                      className="rounded p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                    >
                      {copiedId === entry.id ? (
                        <Check size={12} className="text-emerald-300" />
                      ) : (
                        <Copy size={12} />
                      )}
                    </button>
                  </div>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${isWarn ? "bg-amber-400" : "bg-cyan-400/80"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-xs leading-relaxed text-slate-200">{entry.summary}</p>
                <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                  <span className="truncate">{entry.provider}</span>
                  <span>{entry.status}</span>
                </div>
                <pre className="max-h-40 overflow-auto rounded-lg border border-white/10 bg-black/45 p-2 font-mono text-[10px] leading-relaxed text-indigo-100">
                  {JSON.stringify(entry.output_json, null, 2)}
                </pre>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
