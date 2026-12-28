"use client";

import { CheckCircle, Printer, ShieldCheck, X } from "@phosphor-icons/react";

export interface VisaPacketData {
  packet_ref: string;
  generated_at: string;
  hr_signed_off: boolean;
  hr_officer: string;
  noc_letter: { subject: string; body: string };
  trip: {
    trip_code: string;
    origin_iata: string;
    destination_iata: string;
    departure_date: string | null;
    return_date: string | null;
    purpose: string;
  };
  employee: Record<string, unknown>;
  passport: Record<string, unknown>;
  flight: Record<string, unknown>;
  hotel: Record<string, unknown>;
  insurance: { provider: string; policy_no: string; coverage: string };
}

interface VisaPacketModalProps {
  packet: VisaPacketData | null;
  onClose: () => void;
}

export function VisaPacketModal({ packet, onClose }: VisaPacketModalProps) {
  if (!packet) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Visa Embassy Packet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/20 bg-white text-slate-900 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white print:hidden">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold">Visa Embassy Packet · {packet.packet_ref}</h2>
              <p className="font-mono text-[10px] text-slate-300">
                Print-ready NOC + Flight Hold + Hotel + Insurance Bundle
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Printer size={14} />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close visa packet modal"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs leading-relaxed">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4">
            <div>
              <div className="text-lg font-bold tracking-tight text-slate-900">
                INFO SERVICES LLC
              </div>
              <div className="text-[11px] text-slate-500">
                Global Mobility &amp; HR Compliance · Official Visa Sponsorship Packet
              </div>
            </div>
            <div className="text-right font-mono text-[10px] text-slate-600">
              <div>Ref: {packet.packet_ref}</div>
              <div>Trip: {packet.trip.trip_code}</div>
              <div
                className={`mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold ${
                  packet.hr_signed_off
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                <CheckCircle size={11} />
                {packet.hr_signed_off ? "HR SIGNED OFF" : "PENDING HR SIGN-OFF"}
              </div>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              1. {packet.noc_letter.subject}
            </h3>
            <div className="whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-800">
              {packet.noc_letter.body}
            </div>
            <div className="text-[11px] text-slate-600">
              Authorized Signatory: <strong>{packet.hr_officer}</strong>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-3 space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-500">2. Traveler &amp; Passport</div>
              <div className="font-semibold">{String(packet.employee.full_name ?? "Aarav Sharma")}</div>
              <div className="font-mono text-[11px] text-slate-600">
                Passport: {String(packet.passport.passport_number_masked ?? "Z••••8421")} · Exp:{" "}
                {String(packet.passport.expiry_date ?? "2029-12-12")}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-500">3. Flight Hold</div>
              <div className="font-semibold">{String(packet.flight.provider_ref ?? "BA118")}</div>
              <div className="text-[11px] text-slate-600">
                {String(packet.flight.title ?? "British Airways Direct")} ({String(packet.flight.status ?? "HELD")})
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-500">4. Accommodation</div>
              <div className="font-semibold">{String(packet.hotel.provider_ref ?? "HIL-CW-402")}</div>
              <div className="text-[11px] text-slate-600">
                {String(packet.hotel.title ?? "Hilton London Canary Wharf")}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-500">5. Travel Insurance</div>
              <div className="font-semibold">{packet.insurance.provider}</div>
              <div className="text-[11px] text-slate-600">
                Policy {packet.insurance.policy_no} · {packet.insurance.coverage}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
