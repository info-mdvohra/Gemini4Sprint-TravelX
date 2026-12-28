"use client";

import { useEffect, useState } from "react";
import { Receipt, Vault, Wallet } from "@phosphor-icons/react";
import { TopNav } from "@/components/layout/TopNav";
import { ForexCard3D } from "@/components/spatial/ForexCard3D";
import { api, TripBundle } from "@/lib/api";

export default function FinancePage() {
  const [bundle, setBundle] = useState<TripBundle | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .listTrips()
      .then((trips) => (trips[0] ? api.getTrip(trips[0].id) : null))
      .then((b) => setBundle(b))
      .catch(() => {});
  }, []);

  async function act(fn: (id: number) => Promise<TripBundle>) {
    if (!bundle) return;
    setBusy(true);
    try {
      setBundle(await fn(bundle.trip.id));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <TopNav />
      <main className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Finance &amp; Corporate Forex Treasury
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              85/15 Forex allowance issuance, MCC guardrails, OCR receipt reconciliation, and T+24h auto-sweep.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => act((id) => api.issueForex(id))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              <Wallet size={15} aria-hidden="true" />
              Issue 85/15 Allowance
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act((id) => api.sweepForex(id))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-4 py-2 text-xs font-semibold text-indigo-100 hover:bg-indigo-500/30 disabled:opacity-50"
            >
              <Vault size={15} aria-hidden="true" />
              Execute T+24h Sweep
            </button>
          </div>
        </div>

        {!bundle ? (
          <div className="liquid-glass rounded-2xl p-8 text-center text-xs text-slate-400">
            Loading treasury console…
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="flex flex-col items-start gap-3">
              <ForexCard3D
                forex={bundle.forex}
                busy={busy}
                onSimulateSwipe={() => act((id) => api.simulateSwipe(id))}
              />
            </section>

            <section className="liquid-glass rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Receipt size={18} weight="duotone" className="text-cyan-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-white">OCR Receipt Audit Log</h2>
              </div>
              {bundle.receipts.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No swipes recorded yet. Flip the 3D Forex card to simulate a £42 swipe.
                </p>
              ) : (
                <div className="space-y-2">
                  {bundle.receipts.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-white">{r.merchant_name}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          MCC {r.mcc_code} · {r.currency} {r.amount.toFixed(2)}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                          r.ocr_matched
                            ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
                            : "bg-amber-500/20 text-amber-200 border border-amber-400/30"
                        }`}
                      >
                        {r.ocr_matched ? "OCR MATCHED" : "PENDING OCR"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
