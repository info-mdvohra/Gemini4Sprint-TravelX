"use client";

import { useEffect, useState } from "react";
import { Check, ClockCountdown, X } from "@phosphor-icons/react";
import { TopNav } from "@/components/layout/TopNav";
import { PolicyRadialGauge } from "@/components/spatial/PolicyRadialGauge";
import { api, TripBundle } from "@/lib/api";

export default function ApprovalsPage() {
  const [bundle, setBundle] = useState<TripBundle | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const trips = await api.listTrips();
    if (trips[0]) {
      setBundle(await api.getTrip(trips[0].id));
    }
  }

  useEffect(() => {
    refresh().catch(() => {});
  }, []);

  async function decide(decision: "APPROVED" | "REJECTED") {
    if (!bundle) return;
    setBusy(true);
    try {
      setBundle(await api.decideApproval(bundle.trip.id, decision));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <TopNav />
      <main className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Management 1-Tap Approval Queue
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Approve or reject held itineraries before the 24-hour GDS fare-hold expires.
          </p>
        </div>

        {!bundle ? (
          <div className="liquid-glass rounded-2xl p-8 text-center text-xs text-slate-400">
            Loading approval queue…
          </div>
        ) : (
          <section className="liquid-glass-elevated flex flex-wrap items-center justify-between gap-6 rounded-2xl p-6">
            <div className="space-y-2 max-w-lg">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-100">
                  {bundle.trip.trip_code}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] text-amber-200">
                  <ClockCountdown size={12} aria-hidden="true" />
                  24h Hold Active
                </span>
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-cyan-200">
                  Decision: {bundle.approval?.decision ?? "PENDING"}
                </span>
              </div>
              <h2 className="text-lg font-bold text-white">
                {bundle.trip.origin_iata} → {bundle.trip.destination_iata} ·{" "}
                {bundle.employee?.full_name}
              </h2>
              <p className="text-xs text-slate-300">{bundle.trip.purpose}</p>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => decide("APPROVED")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  <Check size={14} weight="bold" aria-hidden="true" />
                  1-Tap Approve
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => decide("REJECTED")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/25 disabled:opacity-50"
                >
                  <X size={14} weight="bold" aria-hidden="true" />
                  Reject
                </button>
              </div>
            </div>

            <PolicyRadialGauge
              score={bundle.trip.policy_fit_score}
              flightCapInr={bundle.employee?.flight_cap_inr ?? 85000}
            />
          </section>
        )}
      </main>
    </div>
  );
}
