"use client";

import { useState } from "react";
import {
  ArrowCounterClockwise,
  BellRinging,
  CaretDown,
  CaretUp,
  CreditCard,
  Flask,
  ShieldWarning,
  Timer,
  Vault,
  WarningCircle,
} from "@phosphor-icons/react";

interface TimeWarpDockProps {
  busy?: boolean;
  onNudge: () => void;
  onEscalate: () => void;
  onShortPassport: () => void;
  onSwipe: () => void;
  onDisrupt: () => void;
  onSweep: () => void;
  onReset: () => void;
}

export function TimeWarpDock({
  busy = false,
  onNudge,
  onEscalate,
  onShortPassport,
  onSwipe,
  onDisrupt,
  onSweep,
  onReset,
}: TimeWarpDockProps) {
  const [collapsed, setCollapsed] = useState(false);

  const buttons = [
    { label: "+7h Nudge", icon: BellRinging, onClick: onNudge, hint: "Simulate reminder nudge" },
    { label: "+24h Escalate", icon: Timer, onClick: onEscalate, hint: "Escalate to backup approver" },
    { label: "Test <6m Block", icon: WarningCircle, onClick: onShortPassport, hint: "Test short passport expiry" },
    { label: "£42 Swipe", icon: CreditCard, onClick: onSwipe, hint: "Simulate Heathrow Express swipe" },
    { label: "11:30 PM Cancel", icon: ShieldWarning, onClick: onDisrupt, warn: true, hint: "Trigger midnight flight cancel" },
    { label: "T+24h Sweep", icon: Vault, onClick: onSweep, hint: "Auto-sweep unused Forex balance" },
  ];

  if (collapsed) {
    return (
      <div className="fixed bottom-4 left-1/2 z-30 -translate-x-1/2">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="liquid-glass-elevated flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-cyan-200 shadow-2xl transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <Flask size={14} weight="duotone" aria-hidden="true" />
          <span>Show Demo Simulator</span>
          <CaretUp size={13} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div
      role="toolbar"
      aria-label="Simulation Time-Warp Dock"
      className="fixed bottom-4 left-1/2 z-30 -translate-x-1/2 max-w-[96vw]"
    >
      <div className="liquid-glass-elevated flex items-center gap-1 overflow-x-auto rounded-2xl px-2.5 py-2 shadow-2xl">
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          title="Collapse demo simulator bar"
          className="flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan-300 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <Flask size={13} weight="duotone" aria-hidden="true" />
          <span className="hidden md:inline">Sim</span>
          <CaretDown size={11} aria-hidden="true" />
        </button>

        <div className="mx-0.5 h-5 w-px shrink-0 bg-white/15" aria-hidden="true" />

        {buttons.map((b) => {
          const Icon = b.icon;
          return (
            <button
              key={b.label}
              type="button"
              disabled={busy}
              title={b.hint}
              onClick={b.onClick}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                b.warn
                  ? "border border-rose-400/35 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25"
                  : "border border-white/10 bg-white/5 text-slate-100 hover:bg-white/12"
              }`}
            >
              <Icon size={14} weight="duotone" aria-hidden="true" />
              <span>{b.label}</span>
            </button>
          );
        })}

        <div className="mx-1 h-5 w-px shrink-0 bg-white/15" aria-hidden="true" />

        <button
          type="button"
          disabled={busy}
          onClick={onReset}
          title="Reset all demo data back to initial seeded state"
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-medium text-indigo-100 whitespace-nowrap transition hover:bg-indigo-500/25 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <ArrowCounterClockwise size={14} weight="bold" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}
