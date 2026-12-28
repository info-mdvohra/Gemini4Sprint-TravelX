"use client";

import {
  Camera,
  Check,
  DeviceMobile,
  ShieldWarning,
  X,
} from "@phosphor-icons/react";
import { TripBundle } from "@/lib/api";

interface SimTelegramPhoneProps {
  bundle: TripBundle;
  busy?: boolean;
  onApprove: () => void;
  onReject: () => void;
  onOcrReceipt: () => void;
  onConfirmRescue: () => void;
}

export function SimTelegramPhone({
  bundle,
  busy = false,
  onApprove,
  onReject,
  onOcrReceipt,
  onConfirmRescue,
}: SimTelegramPhoneProps) {
  const approvalPending = bundle.approval?.decision === "PENDING";
  const rescuePending = bundle.disruption?.employee_confirm_status === "PENDING";

  return (
    <div className="liquid-glass-elevated flex flex-col overflow-hidden rounded-3xl border border-white/15">
      <div className="flex items-center justify-between border-b border-white/10 bg-slate-900/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <DeviceMobile size={18} weight="duotone" className="text-cyan-400" aria-hidden="true" />
          <div>
            <div className="text-xs font-semibold text-white">Pocket Approval Bot</div>
            <div className="font-mono text-[10px] text-slate-400">Telegram Sim Channel</div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
          SSE LIVE
        </span>
      </div>

      <div className="max-h-[420px] space-y-2.5 overflow-y-auto p-3.5">
        {bundle.notifications.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-xs text-slate-400">
            No notifications yet. Actions across stages stream directly here.
          </div>
        ) : (
          bundle.notifications.map((n) => {
            const actions = n.action_payload?.actions ?? [];
            const showApprove = actions.includes("APPROVE") && approvalPending;
            const showOcr = actions.includes("OCR_RECEIPT");
            const showRescue = actions.includes("CONFIRM_RESCUE") && rescuePending;

            return (
              <div
                key={n.id}
                className="rounded-2xl border border-white/10 bg-slate-900/75 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-semibold text-white">{n.title}</div>
                  <span className="shrink-0 font-mono text-[9px] uppercase text-slate-400">
                    {n.event_key.replaceAll("_", " ")}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-300">{n.message_text}</p>

                {showApprove && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={onApprove}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500/90 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <Check size={14} weight="bold" aria-hidden="true" />
                      1-Tap Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={onReject}
                      aria-label="Reject trip request"
                      className="flex items-center justify-center rounded-xl border border-rose-400/40 bg-rose-500/15 px-2.5 py-1.5 text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
                    >
                      <X size={14} weight="bold" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {showOcr && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onOcrReceipt}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-100 transition hover:bg-cyan-500/25 disabled:opacity-50"
                  >
                    <Camera size={14} weight="duotone" aria-hidden="true" />
                    Snap &amp; Match £42 Receipt OCR
                  </button>
                )}

                {showRescue && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onConfirmRescue}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
                  >
                    <ShieldWarning size={14} weight="fill" aria-hidden="true" />
                    1-Tap Confirm BA-117 Rescue
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
