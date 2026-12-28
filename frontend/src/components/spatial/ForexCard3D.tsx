"use client";

import { useState } from "react";
import { CreditCard, LockKey, ShieldCheck } from "@phosphor-icons/react";
import { TripBundle } from "@/lib/api";

interface ForexCard3DProps {
  forex: TripBundle["forex"];
  busy?: boolean;
  onSimulateSwipe?: () => void;
}

export function ForexCard3D({ forex, busy = false, onSimulateSwipe }: ForexCard3DProps) {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const status = forex?.card_status ?? "LOCKED";
  const cardLoad = forex?.card_load_amount ?? 425;
  const cashPickup = forex?.cash_pickup_amount ?? 75;
  const spent = forex?.spent_amount ?? 0;
  const remaining = Math.max(0, cardLoad - spent);
  const last4 = forex?.card_last4 ?? "4821";
  const mccs = forex?.blocked_mccs ?? [
    "7995 Gambling",
    "5944 Luxury Jewelry",
    "6051 Crypto",
  ];

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 12,
      ry: (px - 0.5) * 14,
      gx: px * 100,
      gy: py * 100,
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setFlipped((v) => !v);
    }
  }

  const statusClass =
    status === "ACTIVE"
      ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/40"
      : status === "SWEPT"
      ? "bg-indigo-500/20 text-indigo-200 border-indigo-400/40"
      : "bg-slate-500/20 text-slate-200 border-white/20";

  return (
    <div style={{ perspective: "1000px" }} className="w-full max-w-md">
      <div
        role="button"
        tabIndex={0}
        aria-label={`Corporate Forex card ending in ${last4}. Press Enter or click to flip for guardrails.`}
        onClick={() => setFlipped((v) => !v)}
        onKeyDown={handleKeyDown}
        onMouseMove={handleMove}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry + (flipped ? 180 : 0)}deg)`,
          transition: "transform 0.45s cubic-bezier(0.22,1,0.36,1)",
        }}
        className="relative h-56 w-full cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        {/* Front Face */}
        <div
          style={{ backfaceVisibility: "hidden" }}
          className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-br from-slate-900 via-indigo-950/95 to-cyan-950/90 p-5 shadow-2xl"
        >
          <div
            aria-hidden="true"
            style={{
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.2), transparent 55%)`,
            }}
            className="pointer-events-none absolute inset-0"
          />
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard size={20} weight="duotone" className="text-cyan-300" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wide text-white">
                Info Services · Forex 85/15
              </span>
            </div>
            <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${statusClass}`}>
              {status}
            </span>
          </div>

          <div className="relative grid grid-cols-3 gap-2">
            <div>
              <div className="font-mono text-[10px] uppercase text-slate-400">Card Bal (85%)</div>
              <div className="text-xl font-bold tabular-nums text-white">
                £{remaining.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase text-slate-400">Cash (15%)</div>
              <div className="text-base font-semibold tabular-nums text-cyan-200">
                £{cashPickup.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase text-slate-400">Spent</div>
              <div className="text-base font-semibold tabular-nums text-amber-200">
                £{spent.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="relative flex items-center justify-between">
            <span className="font-mono text-sm tracking-[0.22em] text-slate-200">
              •••• •••• •••• {last4}
            </span>
            <span className="font-mono text-[10px] text-slate-400">Click to flip →</span>
          </div>
        </div>

        {/* Back Face */}
        <div
          style={{
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
          }}
          className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-indigo-400/30 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-5 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <LockKey size={16} weight="duotone" className="text-amber-300" aria-hidden="true" />
              <span>T-12h / T+24h Guardrails</span>
            </div>
            <ShieldCheck size={16} className="text-emerald-300" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <div className="font-mono text-[10px] uppercase text-slate-400">Blocked MCCs</div>
            <div className="flex flex-wrap gap-1.5">
              {mccs.map((mcc) => (
                <span
                  key={mcc}
                  className="rounded-md border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] text-rose-200"
                >
                  {mcc}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-slate-300">
              Auto-Sweep at T+24h
              {forex?.unused_swept_amount
                ? ` · Swept £${forex.unused_swept_amount.toFixed(2)}`
                : ""}
            </span>
            {onSimulateSwipe && (
              <button
                type="button"
                disabled={busy}
                onClick={(e) => {
                  e.stopPropagation();
                  onSimulateSwipe();
                }}
                className="rounded-lg border border-cyan-400/40 bg-cyan-500/20 px-2.5 py-1 text-[11px] font-medium text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-50"
              >
                Simulate £42 Swipe
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
