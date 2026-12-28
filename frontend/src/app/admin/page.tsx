"use client";

import { useEffect, useState } from "react";
import { Buildings, BookOpenText } from "@phosphor-icons/react";
import { TopNav } from "@/components/layout/TopNav";
import { api } from "@/lib/api";

export default function AdminPage() {
  const [data, setData] = useState<{
    departments: Array<{
      id: number;
      code: string;
      name: string;
      annual_budget_inr: number;
      spent_inr: number;
      flight_cap_inr: number;
      hotel_cap_per_night: number;
      default_per_diem_gbp: number;
    }>;
    policies: Array<{
      id: number;
      department_id: number;
      title: string;
      chunk_text: string;
    }>;
  } | null>(null);

  useEffect(() => {
    api.getAdminOverview().then(setData).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen pb-16">
      <TopNav />
      <main className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Enterprise Multi-Tenant Admin &amp; Policy RAG Index
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Departmental travel budgets, grade caps, and all 10 indexed Policy RAG rules.
          </p>
        </div>

        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Buildings size={18} weight="duotone" className="text-cyan-400" aria-hidden="true" />
            <span>5 Department Tenants</span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data?.departments.map((d) => {
              const pct = Math.min(100, Math.round((d.spent_inr / d.annual_budget_inr) * 100));
              return (
                <div key={d.id} className="liquid-glass rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-white">{d.name}</div>
                      <div className="font-mono text-[10px] text-cyan-300">{d.code}</div>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-200">{pct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums text-slate-300">
                    <div>Flight Cap: ₹{d.flight_cap_inr.toLocaleString("en-IN")}</div>
                    <div>Hotel/N: ₹{d.hotel_cap_per_night.toLocaleString("en-IN")}</div>
                    <div>Per-Diem: £{d.default_per_diem_gbp}</div>
                    <div>Spent: ₹{(d.spent_inr / 100000).toFixed(1)}L</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <BookOpenText size={18} weight="duotone" className="text-indigo-300" aria-hidden="true" />
            <span>10 Indexed Policy RAG Rules</span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {data?.policies.map((p, idx) => (
              <div key={p.id} className="liquid-glass rounded-xl p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">{p.title}</span>
                  <span className="font-mono text-[10px] text-cyan-300">#{idx + 1}</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-300">{p.chunk_text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
