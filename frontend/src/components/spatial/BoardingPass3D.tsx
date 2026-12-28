"use client";

import { useState } from "react";
import { AirplaneInFlight, CheckCircle, QrCode, ShieldCheck } from "@phosphor-icons/react";
import { TripBundle } from "@/lib/api";

interface BoardingPass3DProps {
  bundle: TripBundle;
}

export function BoardingPass3D({ bundle }: BoardingPass3DProps) {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const rescued = bundle.disruption?.employee_confirm_status === "CONFIRMED";
  const flightCode = rescued ? "BA-117" : "BA118";
  const times = rescued ? "07:15 → 13:10" : "09:30 → 15:25";
  const origin = bundle.trip.origin_iata || "BLR";
  const dest = bundle.trip.destination_iata || "LHR";
  const passenger = bundle.employee?.full_name ?? "Aarav Sharma";

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({ rx: (0.5 - py) * 8, ry: (px - 0.5) * 10 });
  }

  return (
    <div style={{ perspective: "1200px" }} className="w-full">
      <div
        role="button"
        tabIndex={0}
        aria-label={`Digital Boarding Pass ${flightCode}. Click or press Enter to view compliance audit.`}
        onClick={() => setFlipped((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setFlipped((v) => !v);
          }
        }}
        onMouseMove={handleMove}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry + (flipped ? 180 : 0)}deg)`,
          transition: "transform 0.5s cubic-bezier(0.22,1,0.36,1)",
        }}
        className="relative h-56 w-full cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        {/* Front Face */}
        <div
          style={{ backfaceVisibility: "hidden" }}
          className={`absolute inset-0 flex overflow-hidden rounded-2xl border shadow-2xl ${
            rescued
              ? "border-amber-400/40 bg-gradient-to-br from-slate-900 via-amber-950/35 to-indigo-950/90"
              : "border-white/15 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-indigo-950/85"
          }`}
        >
          <div className="flex flex-1 flex-col justify-between p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold tracking-wider text-cyan-300">
                  {flightCode}
                </span>
                {rescued && (
                  <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-mono text-[10px] text-amber-200 border border-amber-400/35">
                    RESCUED
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
                <CheckCircle size={12} weight="fill" aria-hidden="true" />
                DIRECT · TRANSIT-SAFE
              </span>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-3xl font-bold tracking-tight text-white">{origin}</div>
                <div className="font-mono text-[10px] text-slate-400">Kempegowda</div>
              </div>
              <div className="flex flex-1 flex-col items-center gap-1">
                <div className="relative flex w-full items-center">
                  <div className="h-px flex-1 bg-gradient-to-r from-cyan-400/40 via-white/60 to-indigo-400/40" />
                  <AirplaneInFlight
                    size={22}
                    weight="duotone"
                    className={`mx-2 ${rescued ? "text-amber-300" : "text-cyan-300"}`}
                    aria-hidden="true"
                  />
                  <div className="h-px flex-1 bg-gradient-to-r from-indigo-400/40 via-white/60 to-cyan-400/40" />
                </div>
                <div className="font-mono text-[10px] tabular-nums text-slate-300">{times}</div>
              </div>
              <div className="text-right">
                <div className="text-3xl font-bold tracking-tight text-white">{dest}</div>
                <div className="font-mono text-[10px] text-slate-400">Heathrow</div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 border-t border-white/10 pt-3 text-[11px]">
              <div>
                <div className="font-mono text-[9px] uppercase text-slate-400">Passenger</div>
                <div className="truncate font-medium text-white">{passenger}</div>
              </div>
              <div>
                <div className="font-mono text-[9px] uppercase text-slate-400">Date</div>
                <div className="font-mono tabular-nums text-slate-200">
                  {bundle.trip.departure_date ?? "2027-01-11"}
                </div>
              </div>
              <div>
                <div className="font-mono text-[9px] uppercase text-slate-400">Gate</div>
                <div className="font-mono text-slate-200">{rescued ? "B14" : "A08"}</div>
              </div>
              <div>
                <div className="font-mono text-[9px] uppercase text-slate-400">Cabin</div>
                <div className="font-mono text-slate-200">Economy</div>
              </div>
            </div>
          </div>

          {/* Perforated stub */}
          <div className="relative flex w-28 shrink-0 flex-col items-center justify-center border-l border-dashed border-white/20 bg-black/25 p-3">
            <span className="absolute -top-2.5 -left-2.5 h-5 w-5 rounded-full bg-[#070913]" aria-hidden="true" />
            <span className="absolute -bottom-2.5 -left-2.5 h-5 w-5 rounded-full bg-[#070913]" aria-hidden="true" />
            <QrCode size={62} weight="regular" className="text-white/90" aria-hidden="true" />
            <div className="mt-2 font-mono text-[9px] tracking-widest text-slate-400">
              {bundle.trip.trip_code}
            </div>
            <div className="font-mono text-[9px] text-cyan-300">Flip audit</div>
          </div>
        </div>

        {/* Back Face */}
        <div
          style={{
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
          }}
          className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-indigo-400/30 bg-gradient-to-br from-slate-950 via-indigo-950/90 to-slate-900 p-5 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <ShieldCheck size={18} weight="duotone" className="text-emerald-300" aria-hidden="true" />
              <span>Compliance &amp; Fare-Hold Audit</span>
            </div>
            <span className="font-mono text-[10px] text-cyan-300">GDS PNR · 7XK92P</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="font-mono text-[9px] uppercase text-slate-400">Flight</div>
              <div className="mt-0.5 font-semibold text-white">{flightCode}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="font-mono text-[9px] uppercase text-slate-400">Transit Rule</div>
              <div className="mt-0.5 font-semibold text-emerald-300">Direct Safe</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="font-mono text-[9px] uppercase text-slate-400">Insurance</div>
              <div className="mt-0.5 font-mono text-white">CORP-INS-991</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="font-mono text-[9px] uppercase text-slate-400">Bleisure Split</div>
              <div className="mt-0.5 font-semibold text-cyan-200">
                {bundle.trip.bleisure_days} night(s)
              </div>
            </div>
          </div>

          <div className="font-mono text-[10px] text-slate-400">
            Status: {bundle.trip.status} · Click to return to boarding pass
          </div>
        </div>
      </div>
    </div>
  );
}
