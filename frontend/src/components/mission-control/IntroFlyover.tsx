"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const WIND_STREAKS = [
  { top: "24%", width: "260px", delay: 0.1, duration: 1.5, opacity: 0.35 },
  { top: "36%", width: "380px", delay: 0.35, duration: 1.25, opacity: 0.45 },
  { top: "48%", width: "300px", delay: 0.6, duration: 1.4, opacity: 0.3 },
  { top: "58%", width: "420px", delay: 0.25, duration: 1.3, opacity: 0.4 },
  { top: "68%", width: "240px", delay: 0.85, duration: 1.6, opacity: 0.28 },
  { top: "76%", width: "340px", delay: 0.5, duration: 1.35, opacity: 0.32 },
];

export function IntroFlyover() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;
    if (window.sessionStorage.getItem("tx_intro_seen") === "1") return;
    window.sessionStorage.setItem("tx_intro_seen", "1");
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 2600);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="intro-flyover"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9 }}
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
          aria-hidden="true"
        >
          {/* Aerodynamic Wind Streaks Passing Across Screen */}
          {WIND_STREAKS.map((w, idx) => (
            <motion.div
              key={idx}
              initial={{ x: "110vw", opacity: 0 }}
              animate={{ x: "-45vw", opacity: [0, w.opacity, 0] }}
              transition={{
                duration: w.duration,
                delay: w.delay,
                repeat: 2,
                ease: "linear",
              }}
              style={{ top: w.top, width: w.width }}
              className="absolute left-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#F5F2EB]/70 to-transparent blur-[0.5px]"
            />
          ))}

          {/* Realistic Widebody Jet Sweeping Left -> Right (Zoomed In -> Zoom Out & Fade) */}
          <motion.div
            initial={{ x: "-82vw", y: "16vh", scale: 2.9, rotate: -9, opacity: 1 }}
            animate={{
              x: ["-82vw", "0vw", "82vw"],
              y: ["16vh", "-2vh", "-18vh"],
              scale: [2.9, 1.45, 0.78],
              rotate: [-9, -3, 2],
              opacity: [1, 1, 0],
            }}
            transition={{
              duration: 2.3,
              times: [0, 0.5, 1],
              ease: [0.22, 0.68, 0.32, 1],
            }}
            className="relative flex items-center will-change-transform"
          >
            {/* Triple Wingtip & Engine Slipstream Contrails */}
            <div className="relative -mr-14 flex flex-col items-end gap-12">
              <div className="h-[2px] w-80 rounded-full bg-gradient-to-r from-transparent via-[#F5F2EB]/40 to-[#F5F2EB]/80 blur-[1.5px]" />
              <div className="h-[3px] w-[420px] rounded-full bg-gradient-to-r from-transparent via-[#C9A96E]/55 to-[#F5F2EB]/90 blur-[2px]" />
              <div className="h-[2px] w-80 rounded-full bg-gradient-to-r from-transparent via-[#F5F2EB]/40 to-[#F5F2EB]/80 blur-[1.5px]" />
            </div>

            {/* Detailed Widebody Jet SVG */}
            <svg
              width="520"
              height="250"
              viewBox="0 0 360 170"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="drop-shadow-[0_32px_48px_rgba(0,0,0,0.88)]"
            >
              <defs>
                <linearGradient id="txFuselageGrad" x1="180" y1="68" x2="180" y2="102" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="55%" stopColor="#EAE6DC" />
                  <stop offset="100%" stopColor="#B8B09E" />
                </linearGradient>
                <linearGradient id="txWingTopGrad" x1="140" y1="15" x2="180" y2="85" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#D9D3C5" />
                  <stop offset="100%" stopColor="#F5F2EB" />
                </linearGradient>
                <linearGradient id="txWingBotGrad" x1="140" y1="85" x2="180" y2="155" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#EAE5D9" />
                  <stop offset="100%" stopColor="#ABA392" />
                </linearGradient>
              </defs>

              {/* Horizontal Tail Stabilizers */}
              <path d="M52 80 L22 50 L38 50 L74 79 Z" fill="#D4CDBC" />
              <path d="M52 90 L22 120 L38 120 L74 91 Z" fill="#B5AD9B" />

              {/* Swept Main Wings */}
              <path d="M148 77 L95 12 L126 12 L205 76 Z" fill="url(#txWingTopGrad)" />
              <path d="M148 93 L95 158 L126 158 L205 94 Z" fill="url(#txWingBotGrad)" />

              {/* Crimson Winglets */}
              <path d="M95 12 L86 6 L104 6 L112 12 Z" fill="#CE1126" />
              <path d="M95 158 L86 164 L104 164 L112 158 Z" fill="#CE1126" />

              {/* Twin Under-Wing Jet Engines */}
              <rect x="148" y="34" width="28" height="10" rx="5" fill="#9CA3AF" />
              <rect x="168" y="35" width="9" height="8" rx="3" fill="#1F2937" />
              <rect x="148" y="126" width="28" height="10" rx="5" fill="#6B7280" />
              <rect x="168" y="127" width="9" height="8" rx="3" fill="#111827" />

              {/* Main Widebody Fuselage */}
              <path
                d="M28 85 C28 73, 255 68, 328 79 C346 82, 346 88, 328 91 C255 102, 28 97, 28 85 Z"
                fill="url(#txFuselageGrad)"
              />

              {/* Champagne Gold Cheatline & Cabin Windows */}
              <path d="M58 85 H310" stroke="#C9A96E" strokeWidth="2.4" />
              <path
                d="M84 80.5 H295"
                stroke="#1E293B"
                strokeWidth="1.5"
                strokeDasharray="2 3.5"
                strokeLinecap="round"
              />

              {/* Crimson Vertical Tail Fin */}
              <path d="M38 82 L16 38 L42 38 L66 79 Z" fill="#CE1126" />
              <path d="M27 48 L43 48" stroke="#C9A96E" strokeWidth="2" />

              {/* Dark Cockpit Windshield */}
              <path d="M312 80.5 L329 82.5 L329 87.5 L312 89.5 Z" fill="#0F172A" />
            </svg>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
