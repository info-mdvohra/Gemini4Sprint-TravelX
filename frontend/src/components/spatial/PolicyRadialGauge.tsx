"use client";

interface PolicyRadialGaugeProps {
  score: number;
  flightCapInr?: number;
}

export function PolicyRadialGauge({
  score,
  flightCapInr = 85000,
}: PolicyRadialGaugeProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex items-center gap-3">
      <div className="relative h-24 w-24 shrink-0">
        <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90" aria-hidden="true">
          <defs>
            <linearGradient id="policyGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="8"
          />
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="url(#policyGrad)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold tabular-nums text-white">{clamped}%</span>
          <span className="font-mono text-[9px] uppercase tracking-wider text-emerald-300">
            Fit
          </span>
        </div>
      </div>
      <div className="space-y-0.5 text-xs">
        <div className="font-semibold text-white">Policy Fit Score</div>
        <div className="text-slate-300 tabular-nums">
          ENG Cap: ₹{flightCapInr.toLocaleString("en-IN")}
        </div>
        <div className="font-mono text-[10px] text-emerald-300">BA118 · ₹68,500 ✓</div>
      </div>
    </div>
  );
}
