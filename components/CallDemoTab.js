/**
 * Live Call Simulation workbench with SpeechRecognition, MediaRecorder fallback, ~3 words/sec demo script, and live risk/stage escalation.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Mic,
  PhoneOff,
  Play,
  Radio,
  Send,
  ShieldCheck,
  Square,
  Volume2,
} from "lucide-react";
import { classifyMicError, startAudioCapture } from "@/lib/audio";
import { fetchJsonWithResilience } from "@/lib/clientFetch";
import { CALL_ANALYSIS_WINDOW_CHARS, FEATURES, PIPELINE_STAGES } from "@/lib/config";
import { getDemoScript } from "@/lib/demoScripts";
import { t } from "@/lib/i18n";
import { SEVERITY_COLORS } from "@/lib/severity";
import { useBackClose } from "@/lib/useBackClose";
import GlassCard from "./GlassCard";

/**
 * Call Demo state machine:
 * - LISTENING (green): default active state or risk < 50
 * - WARNING (amber): risk >= 50
 * - INTERVENTION ("HANG UP NOW"): risk >= 85 AND >= 2 stages including fear or payment
 */
function evaluateCallState(result) {
  if (!result) return "LISTENING";
  const risk = Number(result.risk_score ?? 0);
  const stages = Array.isArray(result.stage_reached) ? result.stage_reached : [];
  const hasFearOrPayment = stages.includes("fear") || stages.includes("payment");

  if (risk >= 85 && stages.length >= 2 && hasFearOrPayment) {
    return "INTERVENTION";
  }
  if (risk >= 50) {
    return "WARNING";
  }
  return "LISTENING";
}

export default function CallDemoTab({
  language = "en-IN",
  onSaveCallToHistory,
  shieldPreview = null,
}) {
  const [isRunning, setIsRunning] = useState(false);
  const [captureMode, setCaptureMode] = useState("idle"); // idle | speech | chunks | script
  const [finalTranscript, setFinalTranscript] = useState("");
  const [interimText, setInterimText] = useState("");
  const [typedLine, setTypedLine] = useState("");
  const [liveResult, setLiveResult] = useState(null);
  const [callState, setCallState] = useState("LISTENING");
  const [interventionDismissed, setInterventionDismissed] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const isRunningRef = useRef(false);
  const captureModeRef = useRef("idle");
  const transcriptRef = useRef("");
  const wordsSinceCheckRef = useRef(0);
  const lastCheckAtRef = useRef(0);
  const lastSpeechAtRef = useRef(0);
  const inFlightRef = useRef(false);
  const prevStateRef = useRef("LISTENING");

  const recognitionRef = useRef(null);
  const chunkStopRef = useRef(null);
  const demoIntervalRef = useRef(null);
  const loopIntervalRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const wakeLockRef = useRef(null);
  const scrollBoxRef = useRef(null);
  const typedInputRef = useRef(null);

  const showIntervention = callState === "INTERVENTION" && !interventionDismissed;
  useBackClose(
    showIntervention,
    () => setInterventionDismissed(true),
    "call-demo-intervention"
  );

  useEffect(() => {
    if (scrollBoxRef.current) {
      scrollBoxRef.current.scrollTop = scrollBoxRef.current.scrollHeight;
    }
  }, [finalTranscript, interimText]);

  const requestWakeLock = useCallback(async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.wakeLock?.request) {
        wakeLockRef.current = await navigator.wakeLock.request("screen");
      }
    } catch {
      // Wake lock unsupported or blocked cleanly
    }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    try {
      if (wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    } catch {
      // Ignore release errors
    }
  }, []);

  const runLiveAnalysis = useCallback(
    async (textToAnalyze, force = false) => {
      const cleaned = textToAnalyze.trim();
      if (!cleaned || inFlightRef.current) return null;

      const now = Date.now();
      const enoughTime = now - lastCheckAtRef.current >= 5800;
      const enoughWords = wordsSinceCheckRef.current >= 15;
      if (!force && !enoughTime && !enoughWords) return null;

      inFlightRef.current = true;
      lastCheckAtRef.current = now;
      wordsSinceCheckRef.current = 0;

      try {
        const windowText = cleaned.slice(-CALL_ANALYSIS_WINDOW_CHARS);
        const res = await fetchJsonWithResilience(
          "/api/analyze",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: windowText, language }),
          },
          { timeoutMs: 13000 }
        );

        if (!res.ok || !res.data) {
          if (res.error) setStatusMessage(res.error);
          return null;
        }
        const data = res.data;
        setLiveResult(data);

        const nextState = evaluateCallState(data);
        setCallState(nextState);

        if (nextState !== prevStateRef.current) {
          if (nextState === "WARNING" || nextState === "INTERVENTION") {
            try {
              navigator.vibrate?.([150, 80, 150]);
            } catch {
              // Ignore vibration errors
            }
          }
          prevStateRef.current = nextState;
        }

        return data;
      } catch {
        return null;
      } finally {
        inFlightRef.current = false;
      }
    },
    [language]
  );

  const appendWords = useCallback((chunkText) => {
    const clean = String(chunkText || "").trim();
    if (!clean) return;
    const next = transcriptRef.current ? `${transcriptRef.current} ${clean}` : clean;
    transcriptRef.current = next;
    lastSpeechAtRef.current = Date.now();
    wordsSinceCheckRef.current += clean.split(/\s+/).filter(Boolean).length;
    setFinalTranscript(next);
  }, []);

  const stopAllCapture = useCallback(
    async ({ saveHistory = true } = {}) => {
      isRunningRef.current = false;
      captureModeRef.current = "idle";
      setIsRunning(false);
      setCaptureMode("idle");
      setInterimText("");
      releaseWakeLock();

      if (loopIntervalRef.current) {
        clearInterval(loopIntervalRef.current);
        loopIntervalRef.current = null;
      }
      if (silenceTimerRef.current) {
        clearInterval(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      if (demoIntervalRef.current) {
        clearInterval(demoIntervalRef.current);
        demoIntervalRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }
      if (chunkStopRef.current) {
        try {
          await chunkStopRef.current();
        } catch {
          // Ignore
        }
        chunkStopRef.current = null;
      }

      const fullText = transcriptRef.current.trim();
      if (saveHistory && fullText && onSaveCallToHistory) {
        const finalAnalysis = (await runLiveAnalysis(fullText, true)) || liveResult;
        if (finalAnalysis) {
          onSaveCallToHistory(fullText, finalAnalysis);
          setStatusMessage("Call transcript & summary saved to History.");
        }
      }
    },
    [liveResult, onSaveCallToHistory, releaseWakeLock, runLiveAnalysis]
  );

  // Re-acquire wake lock and restart SpeechRecognition when tab returns visible
  useEffect(() => {
    function handleVisibilityChange() {
      if (!isRunningRef.current || document.hidden) return;
      requestWakeLock();
      if (captureModeRef.current === "speech" && recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch {
          // Already active
        }
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      isRunningRef.current = false;
      if (loopIntervalRef.current) clearInterval(loopIntervalRef.current);
      if (silenceTimerRef.current) clearInterval(silenceTimerRef.current);
      if (demoIntervalRef.current) clearInterval(demoIntervalRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
      if (chunkStopRef.current) {
        Promise.resolve(chunkStopRef.current()).catch(() => {});
      }
      releaseWakeLock();
    };
  }, [releaseWakeLock, requestWakeLock]);

  function startAgentLoop() {
    if (loopIntervalRef.current) clearInterval(loopIntervalRef.current);
    lastCheckAtRef.current = Date.now();
    loopIntervalRef.current = setInterval(() => {
      if (!isRunningRef.current) return;
      if (transcriptRef.current.trim()) {
        runLiveAnalysis(transcriptRef.current, false);
      }
    }, 1000);
  }

  async function startChunkFallback() {
    captureModeRef.current = "chunks";
    setCaptureMode("chunks");
    setStatusMessage(
      "Using MediaRecorder 5-second audio clips -> /api/transcribe (never stored)."
    );

    let active = true;
    chunkStopRef.current = () => {
      active = false;
    };

    while (active && isRunningRef.current) {
      let handle = null;
      try {
        handle = await startAudioCapture();
        await new Promise((r) => setTimeout(r, 5000));
        if (!active || !isRunningRef.current) {
          await handle.cancel?.();
          break;
        }
        const { blob, filename } = await handle.stop();
        if (blob && blob.size > 0) {
          const form = new FormData();
          form.append("file", blob, filename);
          const res = await fetchJsonWithResilience(
            "/api/transcribe",
            { method: "POST", body: form },
            { timeoutMs: 12000 }
          );
          if (res.ok && res.data?.available && res.data?.transcript) {
            appendWords(res.data.transcript);
            if (wordsSinceCheckRef.current >= 15) {
              runLiveAnalysis(transcriptRef.current, true);
            }
          }
        }
      } catch (err) {
        await handle?.cancel?.();
        setStatusMessage(classifyMicError(err));
        captureModeRef.current = "script";
        setCaptureMode("script");
        break;
      }
    }
  }

  async function handleStartSimulation() {
    setStatusMessage("");
    setInterventionDismissed(false);
    setLiveResult(null);
    setCallState("LISTENING");
    prevStateRef.current = "LISTENING";
    transcriptRef.current = "";
    wordsSinceCheckRef.current = 0;
    lastSpeechAtRef.current = Date.now();
    setFinalTranscript("");
    setInterimText("");
    isRunningRef.current = true;
    setIsRunning(true);

    requestWakeLock();
    startAgentLoop();

    const SpeechRec =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRec) {
      startChunkFallback();
      return;
    }

    captureModeRef.current = "speech";
    setCaptureMode("speech");
    setStatusMessage("Listening live via browser SpeechRecognition...");

    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;

    // Watchdog auto-restarts SpeechRecognition on silent Android timeouts
    if (silenceTimerRef.current) clearInterval(silenceTimerRef.current);
    silenceTimerRef.current = setInterval(() => {
      if (
        isRunningRef.current &&
        captureModeRef.current === "speech" &&
        Date.now() - lastSpeechAtRef.current > 12000 &&
        recognitionRef.current === recognition
      ) {
        try {
          recognition.stop();
        } catch {
          // onend restarts cleanly
        }
      }
    }, 6000);

    recognition.onresult = (event) => {
      lastSpeechAtRef.current = Date.now();
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (res.isFinal) {
          appendWords(res[0].transcript);
          if (wordsSinceCheckRef.current >= 15) {
            runLiveAnalysis(transcriptRef.current, true);
          }
        } else {
          interim += res[0].transcript;
        }
      }
      setInterimText(interim.trim());
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        recognition.onend = null;
        if (silenceTimerRef.current) clearInterval(silenceTimerRef.current);
        setStatusMessage(
          "Microphone permission denied. Type caller lines below or tap 'Play demo script'."
        );
        captureModeRef.current = "script";
        setCaptureMode("script");
        typedInputRef.current?.focus();
      } else if (event.error === "network" || event.error === "audio-capture") {
        // Switch automatically to MediaRecorder chunk pipeline when SpeechRecognition fails
        recognition.onend = null;
        if (silenceTimerRef.current) clearInterval(silenceTimerRef.current);
        try {
          recognition.stop();
        } catch {
          // Ignore
        }
        startChunkFallback();
      }
    };

    recognition.onend = () => {
      if (
        isRunningRef.current &&
        captureModeRef.current === "speech" &&
        recognitionRef.current === recognition
      ) {
        try {
          recognition.start();
        } catch {
          // Ignore rapid restart race
        }
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      startChunkFallback();
    }
  }

  function handlePlayDemoScript() {
    if (isRunningRef.current) {
      stopAllCapture({ saveHistory: false });
    }

    setStatusMessage("Playing prewritten scammer script (~3 words/sec)...");
    setInterventionDismissed(false);
    setLiveResult(null);
    setCallState("LISTENING");
    prevStateRef.current = "LISTENING";
    transcriptRef.current = "";
    wordsSinceCheckRef.current = 0;
    setFinalTranscript("");
    setInterimText("");

    isRunningRef.current = true;
    captureModeRef.current = "script";
    setIsRunning(true);
    setCaptureMode("script");
    requestWakeLock();
    startAgentLoop();

    const words = getDemoScript(language).split(/\s+/).filter(Boolean);
    let idx = 0;

    demoIntervalRef.current = setInterval(() => {
      if (!isRunningRef.current || idx >= words.length) {
        clearInterval(demoIntervalRef.current);
        demoIntervalRef.current = null;
        if (isRunningRef.current) {
          stopAllCapture({ saveHistory: true });
        }
        return;
      }

      const word = words[idx];
      idx += 1;
      appendWords(word);
      if (wordsSinceCheckRef.current >= 15) {
        runLiveAnalysis(transcriptRef.current, true);
      }
    }, 330);
  }

  function handleAddTypedLine(e) {
    e.preventDefault();
    const cleaned = typedLine.trim();
    if (!cleaned) return;
    if (!isRunningRef.current) {
      isRunningRef.current = true;
      captureModeRef.current = "script";
      setIsRunning(true);
      setCaptureMode("script");
      startAgentLoop();
    }
    appendWords(cleaned);
    setTypedLine("");
    runLiveAnalysis(transcriptRef.current, true);
  }

  if (!FEATURES.CALL_DEMO) return null;

  const riskScore = Number(liveResult?.risk_score ?? 0);
  const reachedSet = new Set(liveResult?.stage_reached || []);
  const nextStageIdx = PIPELINE_STAGES.findIndex((s) => !reachedSet.has(s.id));

  const stateBanner =
    callState === "INTERVENTION"
      ? {
          bg: "bg-[#FF5A2C]/15 border-[#FF5A2C]/50 text-[#FF8C6B]",
          label: "CRITICAL — HANG UP NOW",
          Icon: AlertOctagon,
        }
      : callState === "WARNING"
        ? {
            bg: "bg-[#F5A524]/15 border-[#F5A524]/45 text-[#FBC15E]",
            label: "WARNING — SCAM SIGNS RISING",
            Icon: AlertTriangle,
          }
        : {
            bg: "bg-[#22C55E]/12 border-[#22C55E]/35 text-[#6EE7A0]",
            label: isRunning ? "LISTENING — MONITORING CALL" : "READY TO SIMULATE",
            Icon: ShieldCheck,
          };

  const StateIcon = stateBanner.Icon;

  return (
    <>
      {showIntervention && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Live Call Scam Alert"
          className="modal-contain fixed inset-0 z-50 overflow-y-auto bg-gradient-to-b from-[#3A0C05] via-[#1B0704] to-[#050505] px-4 py-6 sm:p-8 safe-top safe-bottom"
        >
          <div className="mx-auto max-w-2xl space-y-6">
            <div className="rounded-[28px] border-2 border-[#FF5A2C] bg-black/55 p-6 sm:p-8 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FF5A2C] text-black px-4 py-1.5 text-sm font-bold uppercase">
                <AlertOctagon size={18} />
                <span>Live Call Alert</span>
              </div>

              <h1 className="text-4xl sm:text-6xl font-bold text-[#FF5A2C]">
                {t(language, "hangUpNow")}
              </h1>

              <p className="text-2xl font-semibold text-white">
                {liveResult?.main_instruction}
              </p>

              <p className="text-[18px] text-[#E4E4E7]">{t(language, "cannotEndCallNote")}</p>

              <div className="rounded-2xl bg-[#1A0D0A] border border-[#FF5A2C]/40 p-4">
                <div className="text-xs uppercase font-semibold text-[#FF8C6B] mb-1">
                  {t(language, "sayExcuseHeading")}
                </div>
                <p className="text-[19px] text-white font-medium">
                  &ldquo;{liveResult?.say_this}&rdquo;
                </p>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setInterventionDismissed(true);
                    stopAllCapture({ saveHistory: true });
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-white text-black font-semibold px-6 py-3.5 min-h-[50px] text-base cursor-pointer"
                >
                  <PhoneOff size={18} />
                  <span>End & save call</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInterventionDismissed(true)}
                  className="rounded-full bg-white/15 hover:bg-white/25 text-white font-medium px-5 py-3.5 min-h-[50px] text-base cursor-pointer"
                >
                  Keep viewing live feed
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-5xl space-y-6 pb-28 md:pb-10">
        <div className="rounded-2xl bg-white/[0.05] border border-white/[0.1] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-[#E4E4E7]">
          <div className="flex items-center gap-2">
            <Radio
              size={16}
              className={isRunning ? "text-[#22C55E] animate-pulse" : "text-[#B4B8C2]"}
            />
            <span>
              <strong>Simulation:</strong> HangUp analyzes speech you provide; it does not
              intercept real calls. Text only—no audio is stored.
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold shrink-0 ${stateBanner.bg}`}
          >
            <StateIcon size={14} />
            {stateBanner.label}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <GlassCard className="lg:col-span-7 p-5 sm:p-6 space-y-4" interactive={false}>
            <div className="flex flex-wrap items-center gap-3">
              {!isRunning ? (
                <button
                  type="button"
                  onClick={handleStartSimulation}
                  className="tap-press inline-flex items-center gap-2.5 rounded-full bg-white hover:bg-[#EAECEF] text-black font-semibold px-6 py-3.5 min-h-[52px] text-base cursor-pointer"
                >
                  <Mic size={19} />
                  <span>Start call simulation</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => stopAllCapture({ saveHistory: true })}
                  className="tap-press inline-flex items-center gap-2.5 rounded-full bg-[#FF5A2C] text-black font-semibold px-6 py-3.5 min-h-[52px] text-base cursor-pointer"
                >
                  <Square size={16} fill="currentColor" />
                  <span>Stop & save call</span>
                </button>
              )}

              <button
                type="button"
                onClick={handlePlayDemoScript}
                className="tap-press inline-flex items-center gap-2 rounded-full bg-[#1B1B1E] hover:bg-[#252529] border border-white/[0.12] text-white font-medium px-5 py-3.5 min-h-[52px] text-sm sm:text-base cursor-pointer"
              >
                <Play size={16} />
                <span>Play demo script</span>
              </button>
            </div>

            {statusMessage && (
              <p role="status" className="text-xs sm:text-sm text-[#B4B8C2]">
                {statusMessage}
              </p>
            )}

            <div
              ref={scrollBoxRef}
              tabIndex={0}
              role="region"
              aria-label="Live call transcript"
              aria-live="polite"
              className="h-56 overflow-y-auto rounded-2xl bg-[#070708] border border-white/[0.08] p-4 text-base leading-relaxed text-[#E4E4E7] thin-scroll"
            >
              {finalTranscript || interimText ? (
                <>
                  <span>{finalTranscript} </span>
                  {interimText && <span className="text-[#9499A3] italic">{interimText}</span>}
                </>
              ) : (
                <span className="text-[#8E939D]">
                  Tap &ldquo;Start call simulation&rdquo; and speak on speakerphone, or tap
                  &ldquo;Play demo script&rdquo; to feed a realistic scammer script word by
                  word.
                </span>
              )}
            </div>

            <form onSubmit={handleAddTypedLine} className="flex gap-2">
              <label htmlFor="call-demo-typed-line" className="sr-only">
                Type what the caller said
              </label>
              <input
                ref={typedInputRef}
                id="call-demo-typed-line"
                type="text"
                value={typedLine}
                onChange={(e) => setTypedLine(e.target.value)}
                placeholder="Type what the caller just said (fallback)..."
                className="flex-1 rounded-full bg-[#09090A] border border-white/[0.1] px-4 py-2.5 min-h-[48px] text-base text-white placeholder:text-[#8E939D] focus:outline-none focus:border-white/35"
              />
              <button
                type="submit"
                disabled={!typedLine.trim()}
                aria-label="Send simulated line"
                className="inline-flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white px-4 min-h-[48px] min-w-[48px] cursor-pointer"
              >
                <Send size={16} />
              </button>
            </form>
          </GlassCard>

          <GlassCard
            tintHex={
              riskScore >= 85
                ? SEVERITY_COLORS.Critical
                : riskScore >= 50
                  ? SEVERITY_COLORS.Medium
                  : SEVERITY_COLORS.Safe
            }
            className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between space-y-4"
            interactive={false}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-[#9499A3]">
                Live risk meter
              </span>
              <span className="text-xs text-[#B4B8C2]">
                {captureMode === "idle" ? "Standby" : `Mode: ${captureMode}`}
              </span>
            </div>

            {shieldPreview ? (
              <div className="flex justify-center">{shieldPreview(riskScore, liveResult)}</div>
            ) : null}

            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-5xl font-light text-white">{riskScore}</span>
                <span className="text-sm text-[#9499A3]"> / 100</span>
              </div>
              <span className="text-sm font-medium text-[#D4D6DC]">
                {liveResult?.scam_type || "Listening for signals..."}
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(4, riskScore)}%`,
                  backgroundColor:
                    riskScore >= 85
                      ? SEVERITY_COLORS.Critical
                      : riskScore >= 50
                        ? SEVERITY_COLORS.Medium
                        : SEVERITY_COLORS.Safe,
                }}
              />
            </div>

            {liveResult?.main_instruction && (
              <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5 text-sm text-white flex items-start gap-2">
                <Volume2 size={16} className="shrink-0 mt-0.5 text-[#D4D6DC]" />
                <span>{liveResult.main_instruction}</span>
              </div>
            )}
          </GlassCard>
        </div>

        <GlassCard className="p-5 sm:p-6 space-y-4" interactive={false}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-medium text-white">
              Live Script Tracker ({reachedSet.size} / 5 stages detected)
            </h2>
            {liveResult?.predicted_next && riskScore >= 25 && (
              <span className="text-xs sm:text-sm text-[#FFB078]">
                Next: {liveResult.predicted_next}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {PIPELINE_STAGES.map((stage, idx) => {
              const reached = reachedSet.has(stage.id);
              const predicted = nextStageIdx === idx && riskScore >= 25;
              return (
                <div
                  key={stage.id}
                  className={`rounded-2xl border p-3.5 transition-all ${
                    reached
                      ? "border-[#FF5A2C]/70 bg-[#FF5A2C]/15 text-white"
                      : predicted
                        ? "border-white/45 bg-white/[0.06] animate-node-pulse text-white"
                        : "border-white/[0.07] bg-[#0A0A0B] text-[#9499A3]"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span>0{idx + 1}</span>
                    <span>{reached ? "Detected" : predicted ? "Next" : "Pending"}</span>
                  </div>
                  <div className="text-sm font-semibold text-white">{stage.shortLabel}</div>
                </div>
              );
            })}
          </div>
        </GlassCard>
      </div>
    </>
  );
}
