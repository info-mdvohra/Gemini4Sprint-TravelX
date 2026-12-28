"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AirplaneTakeoff,
  ArrowLeft,
  ArrowRight,
  BellRinging,
  Check,
  CheckCircle,
  ClockCountdown,
  Compass,
  CreditCard,
  FileArrowUp,
  IdentificationCard,
  Robot,
  ShieldCheck,
  ShieldWarning,
  Sparkle,
  Timer,
  Vault,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { CommandBar, CommandItem } from "@/components/layout/CommandBar";
import { TopNav } from "@/components/layout/TopNav";
import { AgentAutopilotCard } from "@/components/mission-control/AgentAutopilotCard";
import { AgentHeroBanner } from "@/components/mission-control/AgentHeroBanner";
import { AgentXRayDrawer } from "@/components/mission-control/AgentXRayDrawer";
import { IntroFlyover } from "@/components/mission-control/IntroFlyover";
import {
  PocketItineraryData,
  PocketItineraryModal,
} from "@/components/mission-control/PocketItineraryModal";
import { SimTelegramPhone } from "@/components/mission-control/SimTelegramPhone";
import { TimeWarpDock } from "@/components/mission-control/TimeWarpDock";
import { TripOnboardingCard } from "@/components/mission-control/TripOnboardingCard";
import {
  VisaPacketData,
  VisaPacketModal,
} from "@/components/mission-control/VisaPacketModal";
import { BoardingPass3D } from "@/components/spatial/BoardingPass3D";
import { FlightGlobe3D } from "@/components/spatial/FlightGlobe3D";
import { ForexCard3D } from "@/components/spatial/ForexCard3D";
import { PolicyRadialGauge } from "@/components/spatial/PolicyRadialGauge";
import {
  AgentMode,
  AgentRun,
  AgentRunStep,
  api,
  API_BASE,
  TripBundle,
  TripSummary,
  XRayEntry,
} from "@/lib/api";

const STAGES = [
  {
    num: 1,
    label: "Initiation",
    short: "01",
    owner: "Project Head / Employee",
    desc: "Describe a trip in plain English — AgentX parses dates, route, purpose & policy fit automatically.",
  },
  {
    num: 2,
    label: "Policy & Hold",
    short: "02",
    owner: "Autonomous Policy Engine",
    desc: "Verifies departmental flight & hotel caps and locks a 24-hour GDS fare-hold so prices stay protected.",
  },
  {
    num: 3,
    label: "Approval",
    short: "03",
    owner: "Management / Backup",
    desc: "1-tap approval via web or Telegram bot, with automatic T+7h reminder nudge and T+24h escalation.",
  },
  {
    num: 4,
    label: "Passport",
    short: "04",
    owner: "Compliance Engine",
    desc: "Enforces the 6-month validity buffer (Return Date + 182 days) and minimum 2 blank passport pages.",
  },
  {
    num: 5,
    label: "Vision Docs",
    short: "05",
    owner: "Gemini Vision + HR Officer",
    desc: "Scans uploaded visa docs for glare/blur before mandatory human HR sign-off and official NOC drafting.",
  },
  {
    num: 6,
    label: "Transit & Split",
    short: "06",
    owner: "GDS Engine + Employee",
    desc: "Blocks risky Schengen ATV transit routes and cleanly splits personal weekend bleisure costs.",
  },
  {
    num: 7,
    label: "Forex 85/15",
    short: "07",
    owner: "Finance & Treasury",
    desc: "Issues 85% corporate card / 15% emergency cash, reconciles swipes via OCR, and sweeps unused balance.",
  },
  {
    num: 8,
    label: "Rescue",
    short: "08",
    owner: "Autonomous Recovery Agent",
    desc: "Monitors midnight cancellations, auto-holds the next flight, and syncs hotel & Forex card windows.",
  },
];

const STATUS_LABELS: Record<string, string> = {
  INITIATED: "Trip Initiated",
  FARE_HELD: "24h Fare Held",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  PASSPORT_VERIFIED: "Passport Verified",
  PASSPORT_BLOCKED: "Passport Blocked",
  DOCS_READY_FOR_HR: "Docs Ready for HR",
  DOC_FIX_REQUIRED: "Doc Re-Upload Needed",
  HR_SIGNED_OFF: "HR Signed Off & NOC Ready",
  BOOKED: "Booked & Split",
  FOREX_ACTIVE: "Forex Card Active",
  COMPLETED_SWEPT: "Completed & Swept",
  DISRUPTION_RESCUE: "Rescue Needed",
  RESCUE_CONFIRMED: "Rescue Confirmed",
};

function formatCountdown(iso: string | null | undefined, nowMs: number): string {
  if (!iso) return "23:59:59";
  const diff = Math.max(0, new Date(iso).getTime() - nowMs);
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function MissionControlPage() {
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [bundle, setBundle] = useState<TripBundle | null>(null);
  const [activeStage, setActiveStage] = useState<number>(2);
  const [xrayOpen, setXrayOpen] = useState(false);
  const [xrayLogs, setXrayLogs] = useState<XRayEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(true);
  const [tripStarted, setTripStarted] = useState(false);

  useEffect(() => {
    const started =
      typeof window !== "undefined" ? window.localStorage.getItem("tx_trip_started") : null;
    if (started === "1") setTripStarted(true);
  }, []);

  // Stage-specific UI state
  const [nlpPrompt, setNlpPrompt] = useState(
    "Send Aarav Sharma from BLR to LHR Jan 11–15, 2027 for Client AI Architecture Workshop"
  );
  const [bleisureDays, setBleisureDays] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [passportMsg, setPassportMsg] = useState<{ passed: boolean; text: string } | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [visaPacket, setVisaPacket] = useState<VisaPacketData | null>(null);
  const [pocketData, setPocketData] = useState<PocketItineraryData | null>(null);
  const [delayEmail, setDelayEmail] = useState<{ to: string; subject: string; body: string } | null>(null);
  const [vpOoo, setVpOoo] = useState(false);
  const [routingResult, setRoutingResult] = useState<{
    tier: string;
    assigned_name: string;
    reason: string;
    ooo_delegated: boolean;
  } | null>(null);

  // Autonomous Agent Autopilot (Stateful SSE + Persisted History)
  const [agentGoal, setAgentGoal] = useState(
    "Check trip status, verify ENG flight cap policy, validate passport 6-month buffer, inspect transit-safe flights, and pause for human approval."
  );
  const [agentMode, setAgentMode] = useState<AgentMode>("COPILOT");
  const [agentRunning, setAgentRunning] = useState(false);
  const [agentRun, setAgentRun] = useState<AgentRun | null>(null);
  const [agentRunHistory, setAgentRunHistory] = useState<AgentRun[]>([]);
  const [liveAgentSteps, setLiveAgentSteps] = useState<AgentRunStep[]>([]);

  // Policy RAG chat
  const [ragQuestion, setRagQuestion] = useState("");
  const [ragAnswer, setRagAnswer] = useState<{
    answer: string;
    provider?: string;
    latency_ms?: number;
  } | null>(null);

  useEffect(() => {
    const dismissed =
      typeof window !== "undefined" ? window.localStorage.getItem("tx_hide_guide") : null;
    if (dismissed === "1") setShowGuide(false);
  }, []);

  const flashToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  const loadInitial = useCallback(async (preferredTripId?: number) => {
    try {
      const [tripList, xray] = await Promise.all([api.listTrips(), api.getXrayLogs()]);
      setTrips(tripList);
      const targetId = preferredTripId ?? tripList[0]?.id ?? 1;
      const data = await api.getTrip(targetId);
      setBundle(data);
      setActiveStage(data.trip.current_stage);
      setBleisureDays(data.trip.bleisure_days);
      setXrayLogs(xray.logs);
      api
        .listAgentRuns(targetId)
        .then((res) => {
          setAgentRunHistory(res.runs);
          setAgentRun(res.runs[0] ?? null);
        })
        .catch(() => {});
      setErrorMsg(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Failed to connect to Travel-AgentX API.");
    }
  }, []);

  useEffect(() => {
    loadInitial();
    api
      .getOooStatus()
      .then((res) => setVpOoo(Boolean(res.ooo?.MANAGEMENT)))
      .catch(() => {});
  }, [loadInitial]);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // 1-second live fare-hold countdown clock
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Live SSE Event Stream
  useEffect(() => {
    const es = new EventSource(`${API_BASE}/events/stream`);
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === "xray" && msg.payload) {
          setXrayLogs((prev) => [msg.payload as XRayEntry, ...prev].slice(0, 60));
        }
        if (msg.type === "trip_updated" && msg.payload?.trip_id) {
          api
            .getTrip(Number(msg.payload.trip_id))
            .then((fresh) => {
              setBundle(fresh);
              setBleisureDays(fresh.trip.bleisure_days);
            })
            .catch(() => {});
        }
        if (msg.type === "agent_run_started") {
          setAgentRunning(true);
          if (!msg.payload?.resumed) {
            setLiveAgentSteps([]);
          }
        }
        if (msg.type === "agent_step_started" && msg.payload?.tool) {
          setAgentRunning(true);
          setLiveAgentSteps((prev) => [
            ...prev,
            {
              step_index: Number(msg.payload.step_index ?? prev.length + 1),
              tool: String(msg.payload.tool),
              args: (msg.payload.args ?? {}) as Record<string, unknown>,
              status: "RUNNING",
              latency_ms: 0,
            },
          ]);
        }
        if (msg.type === "agent_step_completed" && msg.payload?.tool) {
          setLiveAgentSteps((prev) => {
            const idx = Number(msg.payload.step_index ?? prev.length);
            const next = [...prev];
            const pos = next.findIndex((s) => s.step_index === idx);
            const item: AgentRunStep = {
              step_index: idx,
              tool: String(msg.payload.tool),
              args: (msg.payload.args ?? {}) as Record<string, unknown>,
              result: (msg.payload.result ?? {}) as Record<string, unknown>,
              status: String(msg.payload.status ?? "OK"),
              latency_ms: Number(msg.payload.latency_ms ?? 0),
            };
            if (pos >= 0) next[pos] = item;
            else next.push(item);
            return next;
          });
        }
        if (
          (msg.type === "agent_paused" || msg.type === "agent_completed") &&
          msg.payload?.trip_id
        ) {
          setAgentRunning(false);
          api
            .listAgentRuns(Number(msg.payload.trip_id))
            .then((res) => {
              setAgentRunHistory(res.runs);
              if (res.runs[0]) setAgentRun(res.runs[0]);
            })
            .catch(() => {});
        }
      } catch {
        // ignore keepalive / malformed chunk
      }
    };
    return () => es.close();
  }, []);

  // Ambient midnight disruption theme
  const disruptionPending = bundle?.disruption?.employee_confirm_status === "PENDING";
  useEffect(() => {
    if (disruptionPending) {
      document.body.classList.add("disruption-mode");
    } else {
      document.body.classList.remove("disruption-mode");
    }
    return () => document.body.classList.remove("disruption-mode");
  }, [disruptionPending]);

  async function runAction(
    fn: () => Promise<TripBundle>,
    syncStage = true,
    successNote?: string
  ) {
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await fn();
      setBundle(updated);
      setBleisureDays(updated.trip.bleisure_days);
      if (syncStage) setActiveStage(updated.trip.current_stage);
      if (updated.passport_check) {
        setPassportMsg({
          passed: updated.passport_check.passed,
          text: updated.passport_check.message,
        });
      }
      api.listTrips().then(setTrips).catch(() => {});
      if (successNote) flashToast(successNote);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleDocUpload(simulateBlurry: boolean) {
    if (!bundle) return;
    const fd = new FormData();
    fd.append("doc_type", "BANK_STATEMENT");
    fd.append("simulate_blurry", String(simulateBlurry));
    if (selectedFile && !simulateBlurry) {
      fd.append("file", selectedFile);
    }
    await runAction(
      () => api.uploadDoc(bundle.trip.id, fd),
      true,
      simulateBlurry
        ? "Blurry scan detected — please re-upload or use a clear scan."
        : "Document scanned cleanly! Ready for HR Sign-Off."
    );
  }

  async function handleReset() {
    setBusy(true);
    try {
      await api.resetDemo();
      setPassportMsg(null);
      setRagAnswer(null);
      setAgentRun(null);
      setAgentRunHistory([]);
      setLiveAgentSteps([]);
      setSelectedFile(null);
      setTripStarted(false);
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("tx_trip_started");
      }
      await loadInitial();
      flashToast("Demo reset — ready to initiate a fresh trip.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRunAgent() {
    if (!agentGoal.trim() || !bundle) return;
    setAgentRunning(true);
    setLiveAgentSteps([]);
    setErrorMsg(null);
    try {
      const res = await api.runAgent(agentGoal.trim(), bundle.trip.id, agentMode);
      if (res.bundle) {
        setBundle(res.bundle);
        setActiveStage(res.bundle.trip.current_stage);
      }
      setAgentRun(res);
      setAgentRunHistory((prev) => [res, ...prev.filter((r) => r.id !== res.id)].slice(0, 10));
      flashToast(
        res.paused_at_gate
          ? `Agent executed ${res.steps.length} tools & paused at ${res.paused_at_gate.gate_type}`
          : `Agent completed ${res.steps.length} autonomous tool steps!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Agent run failed");
    } finally {
      setAgentRunning(false);
    }
  }

  async function handleResumeAgent(runId: number, decision: "APPROVED" | "REJECTED") {
    setAgentRunning(true);
    setErrorMsg(null);
    try {
      const res = await api.resumeAgentRun(runId, decision, "Reviewed via Autopilot HITL card");
      if (res.bundle) {
        setBundle(res.bundle);
        setActiveStage(res.bundle.trip.current_stage);
      }
      setAgentRun(res);
      setAgentRunHistory((prev) => [res, ...prev.filter((r) => r.id !== res.id)].slice(0, 10));
      flashToast(
        decision === "APPROVED"
          ? "Approved & resumed — booking and Forex completed!"
          : "Human gate rejected — execution halted."
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to resume agent run");
    } finally {
      setAgentRunning(false);
    }
  }

  async function handleRagAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!ragQuestion.trim()) return;
    setBusy(true);
    try {
      const res = await api.policyChat(ragQuestion.trim());
      setRagAnswer({
        answer: res.answer,
        provider: res.provider,
        latency_ms: res.latency_ms,
      });
    } finally {
      setBusy(false);
    }
  }

  function dismissGuide() {
    setShowGuide(false);
    window.localStorage.setItem("tx_hide_guide", "1");
  }

  function reopenGuide() {
    setShowGuide(true);
    window.localStorage.removeItem("tx_hide_guide");
  }

  function goToStage(num: number) {
    const clamped = Math.max(1, Math.min(8, num));
    setActiveStage(clamped);
    if (bundle) {
      api.jumpStage(bundle.trip.id, clamped).catch(() => {});
    }
  }

  async function handleOpenVisaPacket() {
    if (!bundle) return;
    setBusy(true);
    try {
      const pkt = await api.getVisaPacket(bundle.trip.id);
      setVisaPacket(pkt);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Failed to load visa packet");
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenPocketItinerary() {
    if (!bundle) return;
    setBusy(true);
    try {
      const pkt = await api.getPocketItinerary(bundle.trip.id);
      setPocketData(pkt);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Failed to load pocket itinerary");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleVpOoo() {
    const next = !vpOoo;
    setVpOoo(next);
    try {
      await api.setOooStatus("MANAGEMENT", next);
      const r = await api.evaluateRouting(tripId);
      setRoutingResult(r);
      flashToast(next ? "VP marked OOO — delegated to backup approver!" : "VP back online.");
    } catch {
      setVpOoo(!next);
    }
  }

  async function handleReceiptFileUpload() {
    if (!bundle) return;
    const fd = new FormData();
    fd.append("merchant_name", "Heathrow Express");
    fd.append("amount", "42");
    if (receiptFile) fd.append("file", receiptFile);
    await runAction(
      () => api.uploadReceiptFile(bundle.trip.id, fd),
      false,
      receiptFile ? "Receipt image scanned with Gemini Vision OCR!" : "Receipt reconciled via OCR!"
    );
    setReceiptFile(null);
  }

  async function handleDraftDelayEmail() {
    if (!bundle) return;
    setBusy(true);
    try {
      const mail = await api.getClientDelayEmail(bundle.trip.id);
      setDelayEmail(mail);
      flashToast("Drafted client delay notification email!");
    } finally {
      setBusy(false);
    }
  }

  const tripId = bundle?.trip.id ?? 1;
  const stageMeta = STAGES.find((s) => s.num === activeStage) ?? STAGES[0];
  const progressPct = Math.round(((bundle?.trip.current_stage ?? 1) / 8) * 100);
  const friendlyStatus =
    STATUS_LABELS[bundle?.trip.status ?? ""] ?? bundle?.trip.status ?? "Loading";

  return (
    <div className="min-h-screen pb-28">
      <IntroFlyover />
      <TopNav
        xrayCount={xrayLogs.length}
        onToggleXray={() => setXrayOpen((v) => !v)}
        onOpenCommandBar={() => setCmdOpen(true)}
      />

      {/* Action Feedback Toast */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-20 right-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-950/90 px-4 py-2.5 text-xs font-medium text-emerald-100 shadow-2xl backdrop-blur-xl"
          >
            <CheckCircle size={16} weight="fill" className="text-emerald-400" aria-hidden="true" />
            <span>{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 pt-5 sm:px-6">
        {errorMsg && (
          <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-100">
            {errorMsg}
          </div>
        )}

        {!tripStarted ? (
          <TripOnboardingCard
            prompt={nlpPrompt}
            busy={busy}
            onPromptChange={setNlpPrompt}
            onInitiate={async () => {
              await runAction(
                () => api.createTrip({ nlp_prompt: nlpPrompt }),
                true,
                "Trip initiated! AgentX locked a 24h fare-hold."
              );
              setTripStarted(true);
              if (typeof window !== "undefined") {
                window.localStorage.setItem("tx_trip_started", "1");
              }
            }}
            onSkip={() => {
              setTripStarted(true);
              if (typeof window !== "undefined") {
                window.localStorage.setItem("tx_trip_started", "1");
              }
              flashToast("Loaded demo trip #IS-2027-041.");
            }}
          />
        ) : (
          <>
        {/* Agent-First Command Hero */}
        <AgentHeroBanner
          tripCode={bundle?.trip.trip_code ?? "#IS-2027-041"}
          route={`${bundle?.trip.origin_iata ?? "BLR"} → ${bundle?.trip.destination_iata ?? "LHR"}`}
          progressPct={progressPct}
          currentStage={bundle?.trip.current_stage ?? 2}
          agentGoal={agentGoal}
          agentMode={agentMode}
          agentRunning={agentRunning}
          activeRun={agentRun}
          onGoalChange={setAgentGoal}
          onModeChange={setAgentMode}
          onRun={handleRunAgent}
          onOpenXray={() => setXrayOpen(true)}
        />

        {/* Midnight Disruption Takeover Banner */}
        {disruptionPending && (
          <div className="liquid-glass-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-rose-950/75 via-amber-950/60 to-slate-900/80 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <ShieldWarning size={24} weight="fill" className="text-amber-300 shrink-0" aria-hidden="true" />
              <div>
                <div className="text-sm font-bold text-white">
                  Midnight Disruption Detected · BA-119 (11:30 PM) Cancelled
                </div>
                <div className="text-xs text-amber-100/90">
                  AgentX auto-held BA-117 (07:15 AM), extended Hilton Canary Wharf +1 night &amp; Forex window +24h.
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.confirmDisruption(tripId),
                  true,
                  "Rescue confirmed! Boarding pass switched to BA-117."
                )
              }
              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              1-Tap Confirm BA-117 Rescue
            </button>
          </div>
        )}

        {/* 8-Stage Pipeline Stepper */}
        <section
          aria-label="8-Stage Travel Lifecycle Pipeline"
          className="liquid-glass overflow-x-auto rounded-2xl p-2"
        >
          <div className="flex min-w-[760px] items-center gap-1">
            {STAGES.map((st) => {
              const isSelected = activeStage === st.num;
              const isDone = (bundle?.trip.current_stage ?? 1) > st.num;
              return (
                <button
                  key={st.num}
                  type="button"
                  onClick={() => goToStage(st.num)}
                  title={st.desc}
                  className="relative flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  {isSelected && (
                    <motion.span
                      layoutId="stageHighlight"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-xl border border-cyan-400/45 bg-gradient-to-r from-indigo-500/25 to-cyan-500/20"
                    />
                  )}
                  <span
                    className={`relative flex items-center font-mono text-[10px] ${
                      isSelected
                        ? "text-cyan-300"
                        : isDone
                        ? "text-emerald-300"
                        : "text-slate-400"
                    }`}
                  >
                    {isDone && !isSelected ? (
                      <Check size={12} weight="bold" aria-hidden="true" />
                    ) : (
                      st.short
                    )}
                  </span>
                  <span
                    className={`relative whitespace-nowrap ${
                      isSelected ? "text-white" : isDone ? "text-emerald-100" : "text-slate-300"
                    }`}
                  >
                    {st.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Guided Journey Helper Bar (Progress + Plain-English Explanation + Back/Next) */}
        <section
          aria-label="Guided stage navigation"
          className="liquid-glass flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3.5"
        >
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                Stage {activeStage} of 8
              </span>
              <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-100">
                Owner: {stageMeta.owner}
              </span>
              <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                Overall {progressPct}% complete
              </span>
            </div>
            <p className="text-xs text-slate-200">{stageMeta.desc}</p>
            <div className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={activeStage <= 1}
              onClick={() => goToStage(activeStage - 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Back
            </button>
            <button
              type="button"
              disabled={activeStage >= 8}
              onClick={() => goToStage(activeStage + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:opacity-95 disabled:opacity-40"
            >
              Next Step
              <ArrowRight size={14} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </section>

        {!bundle ? (
          <div className="liquid-glass rounded-2xl p-10 text-center text-sm text-slate-300">
            Loading Mission Control workspace…
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left / Center Primary Column */}
            <div className="space-y-5 lg:col-span-8">
              {/* Trip Summary Header + Trip Switcher + Policy Radial Gauge */}
              <section className="liquid-glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {trips.length > 1 ? (
                      <select
                        aria-label="Select active trip"
                        value={bundle.trip.id}
                        onChange={(e) => loadInitial(Number(e.target.value))}
                        className="rounded-lg border border-indigo-400/40 bg-indigo-950/80 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-100 focus:border-cyan-400 focus:outline-none"
                      >
                        {trips.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.trip_code} · {t.origin_iata}→{t.destination_iata}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-100">
                        {bundle.trip.trip_code}
                      </span>
                    )}
                    <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-cyan-200">
                      {friendlyStatus}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] tabular-nums text-amber-200">
                      <ClockCountdown size={12} aria-hidden="true" />
                      Hold {formatCountdown(bundle.trip.fare_hold_expires_at, nowMs)}
                    </span>
                  </div>
                  <h1 className="text-xl font-bold tracking-tight text-white">
                    {bundle.trip.origin_iata} → {bundle.trip.destination_iata} ·{" "}
                    {bundle.employee?.full_name ?? "Aarav Sharma"}
                  </h1>
                  <p className="text-xs text-slate-300">{bundle.trip.purpose}</p>
                </div>

                <PolicyRadialGauge
                  score={bundle.trip.policy_fit_score}
                  flightCapInr={bundle.employee?.flight_cap_inr ?? 85000}
                />
              </section>

              {/* Interactive 3D Boarding Pass */}
              <BoardingPass3D bundle={bundle} />

              {/* Active Stage Interactive Workspace */}
              <section className="liquid-glass-elevated rounded-2xl p-5 min-h-[240px]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStage}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    {activeStage === 1 && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white">
                          <AirplaneTakeoff size={18} className="text-cyan-400" aria-hidden="true" />
                          <span>Stage 01 · Natural Language Trip Initiation</span>
                        </div>
                        <textarea
                          rows={2}
                          value={nlpPrompt}
                          onChange={(e) => setNlpPrompt(e.target.value)}
                          placeholder="Example: Send Priya from BLR to LHR next month for client workshop..."
                          className="w-full rounded-xl border border-white/15 bg-black/35 p-3 text-xs text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              () => api.createTrip({ nlp_prompt: nlpPrompt }),
                              true,
                              "New trip created and 24h fare-hold locked!"
                            )
                          }
                          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:opacity-95 disabled:opacity-50"
                        >
                          <Sparkle size={15} weight="fill" aria-hidden="true" />
                          Parse &amp; Launch New Trip
                        </button>
                      </div>
                    )}

                    {activeStage === 2 && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white">
                          <ShieldCheck size={18} className="text-emerald-400" aria-hidden="true" />
                          <span>Stage 02 · Policy Check &amp; 24h GDS Fare-Hold</span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                            <div className="font-mono text-[10px] text-slate-400">Held Flight</div>
                            <div className="mt-1 font-semibold text-white">BA118 Direct</div>
                            <div className="font-mono tabular-nums text-emerald-300">₹68,500</div>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                            <div className="font-mono text-[10px] text-slate-400">ENG Flight Cap</div>
                            <div className="mt-1 font-semibold tabular-nums text-white">₹85,000</div>
                            <div className="font-mono text-emerald-300">₹16,500 under cap</div>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                            <div className="font-mono text-[10px] text-slate-400">Hold Expires</div>
                            <div className="mt-1 font-mono text-base font-bold tabular-nums text-amber-200">
                              {formatCountdown(bundle.trip.fare_hold_expires_at, nowMs)}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => goToStage(3)}
                          className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-500/25"
                        >
                          Proceed to 1-Tap Approval →
                        </button>
                      </div>
                    )}

                    {activeStage === 3 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-semibold text-white">
                            <CheckCircle size={18} className="text-cyan-400" aria-hidden="true" />
                            <span>Stage 03 · 1-Tap Approval &amp; SLA Escalation</span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-300">
                            Decision: {bundle.approval?.decision ?? "PENDING"} · Nudges:{" "}
                            {bundle.approval?.nudge_count ?? 0}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () => api.simulateSla(tripId, "T7H_NUDGE"),
                                false,
                                "Sent T+7h reminder nudge to Pocket Bot."
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-white/10"
                          >
                            <BellRinging size={14} aria-hidden="true" />
                            Trigger T+7h Nudge
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () => api.simulateSla(tripId, "T24H_ESCALATE"),
                                false,
                                "Escalated approval to backup approver Priya Nair."
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs font-medium text-amber-100 hover:bg-amber-500/25"
                          >
                            <Timer size={14} aria-hidden="true" />
                            Simulate T+24h Escalate
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () => api.decideApproval(tripId, "APPROVED"),
                                true,
                                "Approved! Unlocked Stage 04 Passport Check."
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                          >
                            <CheckCircle size={14} weight="bold" aria-hidden="true" />
                            1-Tap Approve
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              const r = await api.evaluateRouting(tripId);
                              setRoutingResult(r);
                              flashToast(`Routed → ${r.tier}`);
                            }}
                            className="rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-3 py-2 text-xs font-medium text-indigo-100 hover:bg-indigo-500/25"
                          >
                            Evaluate Auto-Route
                          </button>
                          <button
                            type="button"
                            onClick={handleToggleVpOoo}
                            className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                              vpOoo
                                ? "border-amber-400/50 bg-amber-500/25 text-amber-100"
                                : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                            }`}
                          >
                            VP OOO: {vpOoo ? "ON (Delegated)" : "OFF"}
                          </button>
                        </div>
                        {routingResult && (
                          <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-2.5 text-xs text-indigo-100">
                            <strong>{routingResult.tier}</strong> → {routingResult.assigned_name}.{" "}
                            <span className="text-indigo-200/90">{routingResult.reason}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {activeStage === 4 && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white">
                          <IdentificationCard size={18} className="text-cyan-400" aria-hidden="true" />
                          <span>Stage 04 · 6-Month Passport Buffer Hard-Block</span>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-200 flex flex-wrap items-center justify-between gap-2">
                          <span>
                            Passport:{" "}
                            <strong className="font-mono text-white">
                              {bundle.passport?.passport_number_masked ?? "Z••••8421"}
                            </strong>{" "}
                            · Expiry:{" "}
                            <strong className="font-mono tabular-nums text-white">
                              {bundle.passport?.expiry_date ?? "2029-12-12"}
                            </strong>
                          </span>
                          <span className="font-mono text-emerald-300">
                            {bundle.passport?.blank_pages ?? 4} Blank Pages
                          </span>
                        </div>
                        {passportMsg && (
                          <div
                            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                              passportMsg.passed
                                ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
                                : "border-rose-400/40 bg-rose-500/15 text-rose-100"
                            }`}
                          >
                            {passportMsg.text}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(() => api.checkPassport(tripId, true), false)
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 text-xs font-medium text-rose-100 hover:bg-rose-500/25"
                          >
                            <WarningCircle size={14} aria-hidden="true" />
                            Test &lt;6m Expiry Hard-Block
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () => api.checkPassport(tripId, false),
                                true,
                                "Passport verified! Unlocked Stage 05 Vision Docs."
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                          >
                            <CheckCircle size={14} weight="bold" aria-hidden="true" />
                            Verify Valid Passport
                          </button>
                        </div>
                      </div>
                    )}

                    {activeStage === 5 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-semibold text-white">
                            <FileArrowUp size={18} className="text-cyan-400" aria-hidden="true" />
                            <span>Stage 05 · Gemini Vision AI Document Scan &amp; HR NOC</span>
                          </div>
                        </div>

                        <div className="rounded-xl border border-amber-400/40 bg-amber-500/12 px-3.5 py-2 text-[11px] text-amber-100">
                          AI Pre-Check Only: Mandatory human HR Officer verification is required before NOC issuance.
                        </div>

                        <div className="relative overflow-hidden rounded-xl border border-white/15 bg-black/40 p-4">
                          <div
                            aria-hidden="true"
                            className="animate-laser pointer-events-none absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#22d3ee]"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-1 text-xs">
                              <div className="font-medium text-white">
                                Upload real Bank Statement / Visa Doc (PNG, JPG, PDF)
                              </div>
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                                className="block text-[11px] text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-500/30 file:px-3 file:py-1 file:text-[11px] file:text-indigo-100"
                              />
                            </div>
                            <div className="font-mono text-[10px] text-cyan-300">
                              {bundle.documents.length} doc(s) scanned
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDocUpload(true)}
                            className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-medium text-amber-100 hover:bg-amber-500/25"
                          >
                            Simulate Blurry Scan
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDocUpload(false)}
                            className="rounded-xl border border-cyan-400/40 bg-cyan-500/20 px-3.5 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-500/30"
                          >
                            {selectedFile ? "Scan Uploaded File with Vision AI" : "Upload Clear Scan"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () => api.hrSignoff(tripId),
                                true,
                                "HR signed off & official NOC drafted!"
                              )
                            }
                            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                          >
                            1-Click HR Sign-Off &amp; Draft NOC
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleOpenVisaPacket}
                            className="rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-3.5 py-2 text-xs font-medium text-indigo-100 hover:bg-indigo-500/30"
                          >
                            Open Visa Embassy Packet
                          </button>
                        </div>

                        {bundle.documents.length > 0 && (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {bundle.documents.map((d) => (
                              <div
                                key={d.id}
                                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs"
                              >
                                <div>
                                  <div className="font-semibold text-white">{d.doc_type}</div>
                                  <div className="font-mono text-[10px] text-slate-400">
                                    {d.ai_check_status}
                                  </div>
                                </div>
                                <span
                                  className={`rounded px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                                    d.ai_clarity_score >= 80
                                      ? "bg-emerald-500/20 text-emerald-200"
                                      : "bg-rose-500/20 text-rose-200"
                                  }`}
                                >
                                  {d.ai_clarity_score}%
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {activeStage === 6 && (
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white">
                          <ShieldCheck size={18} className="text-emerald-400" aria-hidden="true" />
                          <span>Stage 06 · Transit-Safe Booking &amp; Bleisure Split</span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                          <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-3">
                            <div className="font-semibold text-white">BA118 · BLR → LHR Direct</div>
                            <div className="text-emerald-200">Transit-Visa Safe ✓ · ₹68,500</div>
                          </div>
                          <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 opacity-85">
                            <div className="font-semibold text-white">LH755 · BLR → FRA → LHR</div>
                            <div className="text-rose-200">BLOCKED: Schengen ATV required</div>
                          </div>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <label htmlFor="bleisure-slider" className="font-medium text-white">
                              Personal Weekend Bleisure Extension
                            </label>
                            <span className="font-mono tabular-nums text-cyan-300">
                              {bleisureDays} night(s) · Personal ₹{(bleisureDays * 14800).toLocaleString("en-IN")}
                            </span>
                          </div>
                          <input
                            id="bleisure-slider"
                            type="range"
                            min={0}
                            max={4}
                            step={1}
                            value={bleisureDays}
                            onChange={(e) => setBleisureDays(Number(e.target.value))}
                            className="w-full accent-cyan-400"
                          />
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              () => api.confirmBooking(tripId, bleisureDays),
                              true,
                              `Booking confirmed with ${bleisureDays} personal bleisure night(s)!`
                            )
                          }
                          className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                        >
                          Confirm BA118 + Hilton Canary Wharf Split
                        </button>
                      </div>
                    )}

                    {activeStage === 7 && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-semibold text-white">
                            <CreditCard size={18} className="text-cyan-400" aria-hidden="true" />
                            <span>Stage 07 · Corporate Forex 85/15 &amp; OCR Reconciliation</span>
                          </div>
                        </div>
                        <div className="flex flex-col gap-4 md:flex-row md:items-center">
                          <ForexCard3D
                            forex={bundle.forex}
                            busy={busy}
                            onSimulateSwipe={() =>
                              runAction(
                                () => api.simulateSwipe(tripId),
                                false,
                                "£42.00 Heathrow Express swipe recorded."
                              )
                            }
                          />
                          <div className="flex flex-1 flex-col gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => api.issueForex(tripId),
                                  false,
                                  "Issued £500 (85% card / 15% emergency cash)."
                                )
                              }
                              className="rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
                            >
                              Issue £500 (85% Card / 15% Cash)
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => api.simulateSwipe(tripId),
                                  false,
                                  "£42.00 Heathrow Express swipe recorded."
                                )
                              }
                              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-100 hover:bg-white/10"
                            >
                              Simulate £42 Heathrow Express Swipe
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => api.uploadReceipt(tripId, "Heathrow Express", 42),
                                  false,
                                  "Receipt matched via OCR!"
                                )
                              }
                              className="rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-4 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-500/25"
                            >
                              Match £42 Receipt via OCR
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => api.sweepForex(tripId),
                                  true,
                                  "T+24h auto-sweep completed!"
                                )
                              }
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/20 px-4 py-2 text-xs font-medium text-indigo-100 hover:bg-indigo-500/30"
                            >
                              <Vault size={14} aria-hidden="true" />
                              Execute T+24h Auto-Sweep
                            </button>
                            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-black/30 p-2">
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                                className="flex-1 text-[10px] text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-cyan-500/25 file:px-2 file:py-1 file:text-[10px] file:text-cyan-100"
                              />
                              <button
                                type="button"
                                disabled={busy}
                                onClick={handleReceiptFileUpload}
                                className="rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 text-[10px] font-medium text-cyan-100 hover:bg-cyan-500/25"
                              >
                                Scan Receipt
                              </button>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  runAction(
                                    () => api.requestForexBoost(tripId, 150, "Urgent client dinner"),
                                    false,
                                    "Sent 1-hour +£150 limit boost request!"
                                  )
                                }
                                className="flex-1 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-[11px] font-medium text-amber-100 hover:bg-amber-500/25"
                              >
                                Request 1h Boost (+£150)
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  runAction(
                                    () => api.approveForexBoost(tripId),
                                    false,
                                    "Boost approved — card limit raised +£150!"
                                  )
                                }
                                className="rounded-xl bg-emerald-500/85 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                              >
                                Approve Boost
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeStage === 8 && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white">
                          <ShieldWarning size={18} className="text-amber-300" aria-hidden="true" />
                          <span>Stage 08 · Midnight Disruption Recovery</span>
                        </div>
                        <p className="text-xs text-slate-300">
                          Simulate an 11:30 PM cancellation of BA-119. AgentX autonomously holds BA-117 (07:15 AM), extends Hilton Canary Wharf +1 night, and extends the Forex card window +24h.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () => api.triggerDisruption(tripId),
                                true,
                                "Disruption rescue ready — tap confirm!"
                              )
                            }
                            className="rounded-xl border border-rose-400/40 bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
                          >
                            Trigger 11:30 PM BA-119 Cancellation
                          </button>
                          {bundle.disruption?.employee_confirm_status === "PENDING" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => api.confirmDisruption(tripId),
                                  true,
                                  "Rescue confirmed! Boarding pass updated to BA-117."
                                )
                              }
                              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                            >
                              1-Tap Confirm BA-117 Rescue
                            </button>
                          )}
                        </div>
                        {bundle.disruption?.employee_confirm_status === "CONFIRMED" && (
                          <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-100">
                            Rescue Confirmed: Boarding pass above updated to BA-117 (07:15 AM). Hotel &amp; Forex card synced.
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleDraftDelayEmail}
                            className="rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3.5 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-500/25"
                          >
                            Auto-Draft Client Delay Email
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleOpenPocketItinerary}
                            className="rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-3.5 py-2 text-xs font-medium text-indigo-100 hover:bg-indigo-500/25"
                          >
                            Open Pocket Itinerary Card
                          </button>
                        </div>
                        {delayEmail && (
                          <div className="rounded-xl border border-white/15 bg-black/40 p-3 text-xs space-y-1">
                            <div className="font-mono text-[10px] text-cyan-300">
                              To: {delayEmail.to}
                            </div>
                            <div className="font-semibold text-white">{delayEmail.subject}</div>
                            <p className="whitespace-pre-line text-[11px] leading-relaxed text-slate-300">
                              {delayEmail.body}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </section>

              {/* Photorealistic 3D Flight Corridor Globe */}
              <FlightGlobe3D disruptionActive={disruptionPending} />
            </div>

            {/* Right Rail: Autonomous Agent Autopilot + Pocket Telegram Sim + Policy RAG */}
            <div className="space-y-5 lg:col-span-4">
              <AgentAutopilotCard
                agentGoal={agentGoal}
                agentMode={agentMode}
                agentRunning={agentRunning}
                activeRun={agentRun}
                runHistory={agentRunHistory}
                liveSteps={liveAgentSteps}
                onGoalChange={setAgentGoal}
                onModeChange={setAgentMode}
                onRun={handleRunAgent}
                onSelectRun={(r) => setAgentRun(r)}
                onResumeDecision={handleResumeAgent}
              />

              <SimTelegramPhone
                bundle={bundle}
                busy={busy}
                onApprove={() =>
                  runAction(
                    () => api.decideApproval(tripId, "APPROVED"),
                    true,
                    "Approved from Pocket Bot!"
                  )
                }
                onReject={() =>
                  runAction(() => api.decideApproval(tripId, "REJECTED"), false, "Trip rejected.")
                }
                onOcrReceipt={() =>
                  runAction(
                    () => api.uploadReceipt(tripId, "Heathrow Express", 42),
                    false,
                    "Receipt matched via OCR!"
                  )
                }
                onConfirmRescue={() =>
                  runAction(
                    () => api.confirmDisruption(tripId),
                    true,
                    "Rescue confirmed from Pocket Bot!"
                  )
                }
              />

              {/* Policy RAG Assistant */}
              <section className="liquid-glass rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Robot size={18} weight="duotone" className="text-indigo-300" aria-hidden="true" />
                  <div>
                    <h2 className="text-xs font-semibold text-white">Policy RAG Assistant</h2>
                    <p className="font-mono text-[10px] text-slate-400">
                      Grounded on 10 Info Services policy rules
                    </p>
                  </div>
                </div>
                <form onSubmit={handleRagAsk} className="flex gap-2">
                  <input
                    type="text"
                    value={ragQuestion}
                    onChange={(e) => setRagQuestion(e.target.value)}
                    placeholder="What is ENG flight cap?"
                    aria-label="Ask policy RAG assistant"
                    className="flex-1 rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-indigo-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
                  >
                    Ask
                  </button>
                </form>
                {ragAnswer && (
                  <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-3 text-xs leading-relaxed text-indigo-100 space-y-1.5">
                    <p>{ragAnswer.answer}</p>
                    {ragAnswer.provider && (
                      <div className="font-mono text-[9px] text-indigo-300/80">
                        {ragAnswer.provider} · {ragAnswer.latency_ms}ms
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
          </>
        )}
      </main>

      <TimeWarpDock
        busy={busy}
        onNudge={() =>
          runAction(() => api.simulateSla(tripId, "T7H_NUDGE"), false, "Sent T+7h nudge.")
        }
        onEscalate={() =>
          runAction(() => api.simulateSla(tripId, "T24H_ESCALATE"), false, "Escalated to backup approver.")
        }
        onShortPassport={() => runAction(() => api.checkPassport(tripId, true))}
        onSwipe={() =>
          runAction(() => api.simulateSwipe(tripId), false, "£42.00 swipe recorded.")
        }
        onDisrupt={() =>
          runAction(() => api.triggerDisruption(tripId), true, "Disruption rescue ready!")
        }
        onSweep={() =>
          runAction(() => api.sweepForex(tripId), true, "T+24h auto-sweep completed.")
        }
        onReset={handleReset}
      />

      <AgentXRayDrawer
        open={xrayOpen}
        logs={xrayLogs}
        onClose={() => setXrayOpen(false)}
      />

      <CommandBar
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        extraCommands={[
          {
            id: "cmd-new-trip-guide",
            label: "Start New Trip (Guided Initiation)",
            hint: "Onboarding",
            group: "Stage",
            action: () => {
              setTripStarted(false);
              if (typeof window !== "undefined") {
                window.localStorage.removeItem("tx_trip_started");
              }
            },
          },
          {
            id: "cmd-visa-pkt",
            label: "Open Visa Embassy Packet (Print / PDF)",
            hint: "Stage 05",
            group: "Docs",
            action: handleOpenVisaPacket,
          },
          {
            id: "cmd-pocket",
            label: "Open Pocket Itinerary Card",
            hint: "QR + SOS",
            group: "Pocket",
            action: handleOpenPocketItinerary,
          },
          {
            id: "cmd-delay-email",
            label: "Auto-Draft Client Delay Email",
            hint: "Stage 08",
            group: "Rescue",
            action: handleDraftDelayEmail,
          },
          {
            id: "cmd-agent-run",
            label: "Run Autonomous Agent",
            hint: agentMode,
            group: "Agent",
            action: handleRunAgent,
          },
          ...STAGES.map((st) => ({
            id: `cmd-stage-${st.num}`,
            label: `Jump to Stage ${st.short}: ${st.label}`,
            hint: st.owner,
            group: "Stage",
            action: () => goToStage(st.num),
          })),
        ] as CommandItem[]}
      />

      <VisaPacketModal packet={visaPacket} onClose={() => setVisaPacket(null)} />
      <PocketItineraryModal data={pocketData} onClose={() => setPocketData(null)} />
    </div>
  );
}
