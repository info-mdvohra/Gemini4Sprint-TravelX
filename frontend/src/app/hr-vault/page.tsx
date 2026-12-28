"use client";

import { useEffect, useState } from "react";
import { IdentificationCard, ShieldCheck, Warning } from "@phosphor-icons/react";
import { TopNav } from "@/components/layout/TopNav";
import { api, TripBundle } from "@/lib/api";

export default function HrVaultPage() {
  const [bundle, setBundle] = useState<TripBundle | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .listTrips()
      .then((trips) => (trips[0] ? api.getTrip(trips[0].id) : null))
      .then((b) => setBundle(b))
      .catch(() => {});
  }, []);

  async function signoff() {
    if (!bundle) return;
    setBusy(true);
    try {
      setBundle(await api.hrSignoff(bundle.trip.id));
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
            HR Compliance Vault
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Passport validity verification, Vision AI document clarity audit, and official NOC drafting.
          </p>
        </div>

        {/* Mandatory Amber AI Disclaimer */}
        <div className="flex items-start gap-3 rounded-2xl border border-amber-400/45 bg-amber-500/12 p-4 text-xs text-amber-100">
          <Warning size={20} weight="fill" className="shrink-0 text-amber-300" aria-hidden="true" />
          <div>
            <strong>Mandatory AI Human-Review Disclaimer:</strong> Automated Gemini Vision AI document clarity scores are pre-checks only. Every visa packet requires final sign-off by a human HR Officer before an official Info Services NOC is issued.
          </div>
        </div>

        {!bundle ? (
          <div className="liquid-glass rounded-2xl p-8 text-center text-xs text-slate-400">
            Loading compliance vault…
          </div>
        ) : (
          <div className="space-y-5">
            <section className="liquid-glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <IdentificationCard size={28} weight="duotone" className="text-cyan-400" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold text-white">
                    {bundle.employee?.full_name} · Masked Passport
                  </div>
                  <div className="font-mono text-xs text-slate-300">
                    {bundle.passport?.passport_number_masked} · Expiry{" "}
                    {bundle.passport?.expiry_date} · {bundle.passport?.blank_pages} blank pages
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={signoff}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <ShieldCheck size={16} weight="bold" aria-hidden="true" />
                1-Click HR Sign-Off &amp; Draft NOC
              </button>
            </section>

            <section className="liquid-glass rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white">Uploaded Trip Documents</h2>
              {bundle.documents.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No documents uploaded yet. Clicking HR Sign-Off will attach a verified default bank statement and auto-draft the NOC.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {bundle.documents.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-white/10 bg-white/5 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">{d.doc_type}</span>
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] tabular-nums ${
                            d.ai_clarity_score >= 80
                              ? "bg-emerald-500/20 text-emerald-200"
                              : "bg-rose-500/20 text-rose-200"
                          }`}
                        >
                          Clarity {d.ai_clarity_score}%
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        Status: {d.ai_check_status} · File: {d.file_path}
                      </div>
                      {d.hr_approved_at && (
                        <div className="font-mono text-[10px] text-emerald-300">
                          HR Approved ✓
                        </div>
                      )}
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
