"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AirplaneTilt,
  Command,
  FilePdf,
  MagnifyingGlass,
  NavigationArrow,
  QrCode,
  ShieldWarning,
  Sparkle,
  X,
} from "@phosphor-icons/react";

export interface CommandItem {
  id: string;
  label: string;
  hint: string;
  group: string;
  action: () => void;
}

interface CommandBarProps {
  open: boolean;
  onClose: () => void;
  extraCommands?: CommandItem[];
}

export function CommandBar({ open, onClose, extraCommands = [] }: CommandBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const commands = useMemo<CommandItem[]>(() => {
    const navCommands: CommandItem[] = [
      {
        id: "nav-home",
        label: "Mission Control",
        hint: "/",
        group: "Navigate",
        action: () => router.push("/"),
      },
      {
        id: "nav-approvals",
        label: "Approvals Queue",
        hint: "/approvals",
        group: "Navigate",
        action: () => router.push("/approvals"),
      },
      {
        id: "nav-hr",
        label: "HR Compliance Vault",
        hint: "/hr-vault",
        group: "Navigate",
        action: () => router.push("/hr-vault"),
      },
      {
        id: "nav-finance",
        label: "Finance & Forex Treasury",
        hint: "/finance",
        group: "Navigate",
        action: () => router.push("/finance"),
      },
      {
        id: "nav-admin",
        label: "Admin & Policy RAG Index",
        hint: "/admin",
        group: "Navigate",
        action: () => router.push("/admin"),
      },
    ];
    return [...extraCommands, ...navCommands];
  }, [extraCommands, router]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        c.hint.toLowerCase().includes(q)
    );
  }, [commands, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 pt-[12vh] px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Global Agent Command Bar"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-cyan-400/35 bg-[#0a0f1f]/95 shadow-2xl shadow-cyan-500/15 backdrop-blur-2xl"
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <MagnifyingGlass size={18} className="text-cyan-300" aria-hidden="true" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command, stage, or page (e.g., visa packet, rescue, finance)..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command bar"
            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={15} />
          </button>
        </div>

        <div className="max-h-[55vh] space-y-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No matching commands for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((cmd) => {
              const Icon =
                cmd.group === "Agent"
                  ? Sparkle
                  : cmd.group === "Docs"
                  ? FilePdf
                  : cmd.group === "Rescue"
                  ? ShieldWarning
                  : cmd.group === "Pocket"
                  ? QrCode
                  : cmd.group === "Stage"
                  ? AirplaneTilt
                  : NavigationArrow;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => {
                    cmd.action();
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-cyan-500/15"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-cyan-300">
                      <Icon size={14} weight="duotone" />
                    </span>
                    <div>
                      <div className="text-xs font-medium text-white">{cmd.label}</div>
                      <div className="font-mono text-[10px] text-slate-400">{cmd.group}</div>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">{cmd.hint}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 font-mono text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Command size={11} /> Travel-AgentX Quick Actions
          </span>
          <span>{filtered.length} commands</span>
        </div>
      </div>
    </div>
  );
}
