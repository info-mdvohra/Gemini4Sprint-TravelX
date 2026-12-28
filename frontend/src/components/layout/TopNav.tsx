"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AirplaneTilt,
  CheckCircle,
  Cpu,
  GlobeHemisphereWest,
  MagnifyingGlass,
  ShieldCheck,
  SignIn,
  SlidersHorizontal,
  Sparkle,
  Wallet,
} from "@phosphor-icons/react";
import { api, DemoUser } from "@/lib/api";

interface TopNavProps {
  xrayCount?: number;
  onToggleXray?: () => void;
  onOpenCommandBar?: () => void;
  onRoleChanged?: (user: DemoUser) => void;
}

const NAV_ITEMS = [
  { href: "/", label: "Agent Hub", icon: Sparkle },
  { href: "/approvals", label: "Approvals", icon: CheckCircle },
  { href: "/hr-vault", label: "HR Vault", icon: ShieldCheck },
  { href: "/finance", label: "Finance", icon: Wallet },
  { href: "/admin", label: "Admin", icon: SlidersHorizontal },
];

export function TopNav({
  xrayCount = 0,
  onToggleXray,
  onOpenCommandBar,
  onRoleChanged,
}: TopNavProps) {
  const pathname = usePathname();
  const [personas, setPersonas] = useState<DemoUser[]>([]);
  const [activeRole, setActiveRole] = useState<string>("EMPLOYEE");

  useEffect(() => {
    const savedRole =
      typeof window !== "undefined" ? window.localStorage.getItem("tx_role") : null;
    if (savedRole) setActiveRole(savedRole);

    api
      .getPersonas()
      .then((res) => setPersonas(res.personas))
      .catch(() => {});
  }, []);

  async function handleRoleSwitch(role: string) {
    setActiveRole(role);
    try {
      const res = await api.switchPersona(role);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("tx_token", res.access_token);
        window.localStorage.setItem("tx_role", res.user.role);
        window.localStorage.setItem("tx_user", JSON.stringify(res.user));
      }
      onRoleChanged?.(res.user);
    } catch {
      // keep UI responsive even if offline
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050814]/88 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand */}
        <Link href="/" className="flex shrink-0 items-center gap-2.5 group focus:outline-none">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-400 shadow-lg shadow-cyan-500/20 transition-transform group-hover:scale-105">
            <AirplaneTilt size={18} weight="duotone" className="text-white" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tracking-tight text-white">Travel-AgentX</span>
              <span className="hidden md:inline-flex items-center rounded-full border border-cyan-400/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-cyan-300">
                AGENTIC
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">
              <GlobeHemisphereWest size={10} aria-hidden="true" />
              <span>Info Services</span>
            </div>
          </div>
        </Link>

        {/* Primary Navigation Pill Group */}
        <nav
          className="hidden lg:flex items-center gap-0.5 rounded-xl border border-white/10 bg-white/[0.03] p-1"
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  active
                    ? "bg-gradient-to-r from-indigo-500/30 to-cyan-500/25 text-white border border-cyan-400/35 shadow-sm"
                    : "text-slate-300 hover:bg-white/5 hover:text-white border border-transparent"
                }`}
              >
                <Icon
                  size={14}
                  weight={active ? "fill" : "regular"}
                  className={active ? "text-cyan-300" : "text-slate-400"}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {onOpenCommandBar && (
            <button
              type="button"
              onClick={onOpenCommandBar}
              aria-label="Open Cmd+K Command Bar"
              className="hidden md:inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 transition hover:border-cyan-400/40 hover:bg-white/[0.07] hover:text-white"
            >
              <MagnifyingGlass size={13} className="text-cyan-300" aria-hidden="true" />
              <span className="text-[11px]">Ask or jump…</span>
              <kbd className="rounded border border-white/15 bg-black/30 px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                Ctrl+K
              </kbd>
            </button>
          )}

          <select
            aria-label="Switch demo persona"
            value={activeRole}
            onChange={(e) => handleRoleSwitch(e.target.value)}
            className="rounded-xl border border-white/12 bg-slate-900/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-100 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
          >
            {(personas.length > 0
              ? personas
              : [
                  { role: "EMPLOYEE", full_name: "Aarav Sharma", department_code: "ENG" },
                  { role: "PROJECT_HEAD", full_name: "Priya Nair", department_code: "ENG" },
                  { role: "MANAGEMENT", full_name: "Vikram Mehta", department_code: "MGMT" },
                  { role: "HR", full_name: "Ananya Iyer", department_code: "HR" },
                  { role: "FINANCE", full_name: "Rohan Kapoor", department_code: "FIN" },
                  { role: "ADMIN", full_name: "SysAdmin Ops", department_code: "MGMT" },
                ]
            ).map((p) => (
              <option key={p.role} value={p.role}>
                {p.role.replace("_", " ")} · {p.full_name.split(" ")[0]}
              </option>
            ))}
          </select>

          {onToggleXray && (
            <button
              type="button"
              onClick={onToggleXray}
              aria-label="Toggle AI Agent X-Ray telemetry drawer"
              className="flex items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-medium text-indigo-100 transition hover:bg-indigo-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <Cpu size={14} weight="duotone" className="text-cyan-300" aria-hidden="true" />
              <span className="hidden sm:inline">X-Ray</span>
              <span className="rounded bg-indigo-400/25 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-white">
                {xrayCount}
              </span>
            </button>
          )}

          <Link
            href="/login"
            aria-label="Switch persona login page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/12 bg-white/[0.04] text-slate-300 transition hover:bg-white/10 hover:text-white"
            title="Personas"
          >
            <SignIn size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Compact Mobile Nav */}
      <nav
        className="flex lg:hidden items-center gap-1 overflow-x-auto border-t border-white/5 px-4 py-1.5"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                active
                  ? "bg-cyan-500/20 text-white border border-cyan-400/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Icon size={12} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
