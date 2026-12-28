"use client";

import { AirplaneTakeoff, BuildingOffice, CreditCard, PhoneCall, QrCode, X } from "@phosphor-icons/react";

export interface PocketItineraryData {
  trip_code: string;
  traveler: string;
  route: string;
  dates: string;
  active_flight: string;
  pnr: string;
  terminal_gate: string;
  hotel: string;
  hotel_checkin: string;
  embassy_sos: string;
  forex_card_last4: string;
  forex_balance_gbp: number;
  forex_status: string;
  offline_qr_payload: string;
}

interface PocketItineraryModalProps {
  data: PocketItineraryData | null;
  onClose: () => void;
}

export function PocketItineraryModal({ data, onClose }: PocketItineraryModalProps) {
  if (!data) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Traveler Pocket Itinerary"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm overflow-hidden rounded-3xl border border-cyan-400/35 bg-gradient-to-b from-[#0f172a] to-[#070913] text-white shadow-2xl shadow-cyan-500/20"
      >
        <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-5 py-3.5">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-cyan-300">
              Pocket Companion · {data.trip_code}
            </div>
            <div className="text-sm font-bold">{data.traveler}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pocket itinerary"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3 p-5 text-xs">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-200">
                <AirplaneTakeoff size={15} /> {data.active_flight}
              </span>
              <span className="font-mono text-[10px] text-emerald-300">PNR {data.pnr}</span>
            </div>
            <div className="text-sm font-bold">{data.route}</div>
            <div className="text-[11px] text-slate-300">{data.dates}</div>
            <div className="font-mono text-[10px] text-slate-400">{data.terminal_gate}</div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-1">
            <div className="inline-flex items-center gap-1.5 font-semibold text-indigo-200">
              <BuildingOffice size={15} /> {data.hotel}
            </div>
            <div className="text-[11px] text-slate-300">{data.hotel_checkin}</div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
                <CreditCard size={15} /> Forex •••• {data.forex_card_last4}
              </div>
              <div className="font-mono text-[10px] text-slate-400">{data.forex_status}</div>
            </div>
            <div className="font-mono text-base font-bold text-white">
              £{data.forex_balance_gbp.toFixed(2)}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3 flex items-start gap-2 text-[11px] text-amber-100">
            <PhoneCall size={15} className="mt-0.5 shrink-0 text-amber-300" />
            <span>{data.embassy_sos}</span>
          </div>

          <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-black/40 p-3.5">
            <QrCode size={52} weight="duotone" className="text-cyan-300" />
            <div className="font-mono text-[9px] text-slate-400">{data.offline_qr_payload}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
