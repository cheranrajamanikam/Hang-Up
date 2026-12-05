/**
 * Primary Check screen for pasting/typing, voice capture, screenshot upload/camera, and samples.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  Download,
  ImagePlus,
  Lock,
  Mic,
  RefreshCw,
  Square,
  X,
} from "lucide-react";
import { classifyMicError, startAudioCapture } from "@/lib/audio";
import { fetchJsonWithResilience } from "@/lib/clientFetch";
import { FEATURES, MAX_AUDIO_SECONDS, MAX_INPUT_CHARS, PIPELINE_STAGES } from "@/lib/config";
import { t } from "@/lib/i18n";
import { compressScreenshot } from "@/lib/image";
import { SAMPLE_MESSAGES } from "@/lib/samples";
import GlassCard from "./GlassCard";
import GuardianShield3D from "./GuardianShield3D";
import ShieldLogo from "./ShieldLogo";

export default function CheckTab({
  text,
  language = "en-IN",
  onTextChange,
  onAnalyze,
  onAnalyzeImage,
  isAnalyzing,
  error,
  onRetry,
  iosHint,
  canInstall = false,
  onInstallClick,
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isReadingImage, setIsReadingImage] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceMessage, setVoiceMessage] = useState("");
  const [activeScanStage, setActiveScanStage] = useState(0);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const recorderRef = useRef(null);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const textareaRef = useRef(null);

  // Animate Script Tracker nodes left-to-right while AI runs
  useEffect(() => {
    if (!isAnalyzing) {
      setActiveScanStage(0);
      return undefined;
    }
    const interval = setInterval(() => {
      setActiveScanStage((prev) => (prev + 1) % PIPELINE_STAGES.length);
    }, 520);
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  // Detect Android/iOS soft keyboard via visualViewport so sticky CTA doesn't obscure typing
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return undefined;
    const vv = window.visualViewport;
    const baseHeight = window.innerHeight;

    function handleViewportChange() {
      const heightDiff = baseHeight - vv.height;
      setKeyboardOpen(heightDiff > 140 && window.innerWidth < 768);
    }

    vv.addEventListener("resize", handleViewportChange);
    return () => vv.removeEventListener("resize", handleViewportChange);
  }, []);

  // Cleanup recorder if component unmounts
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current) {
        recorderRef.current.cancel?.();
      }
    };
  }, []);

  async function stopAndTranscribe() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const activeRecorder = recorderRef.current;
    recorderRef.current = null;
    setIsRecording(false);

    if (!activeRecorder) return;

    setIsTranscribing(true);
    setVoiceMessage("");

    try {
      const { blob, filename } = await activeRecorder.stop();
      if (!blob || blob.size === 0) {
        setVoiceMessage("Voice clip was empty. Please try again or type.");
        return;
      }

      const form = new FormData();
      form.append("file", blob, filename);

      const res = await fetchJsonWithResilience(
        "/api/transcribe",
        { method: "POST", body: form },
        { timeoutMs: 14000 }
      );

      if (!res.ok || !res.data?.available || !res.data?.transcript) {
        setVoiceMessage(
          res.data?.error || res.error || "Voice not available, please type or paste."
        );
        return;
      }

      const combined = text.trim()
        ? `${text.trim()}\n${res.data.transcript}`
        : res.data.transcript;
      onTextChange(combined.slice(0, MAX_INPUT_CHARS));
      setVoiceMessage("Voice converted to text. Please review it below and tap Check now.");
    } catch {
      setVoiceMessage("Voice not available, please type or paste.");
    } finally {
      setIsTranscribing(false);
      setRecordSeconds(0);
    }
  }

  async function handleStartRecording() {
    setVoiceMessage("");
    try {
      const handle = await startAudioCapture();
      recorderRef.current = handle;
      setRecordSeconds(0);
      setIsRecording(true);

      let elapsed = 0;
      timerRef.current = setInterval(() => {
        elapsed += 1;
        setRecordSeconds(elapsed);
        if (elapsed >= MAX_AUDIO_SECONDS) {
          stopAndTranscribe();
        }
      }, 1000);
    } catch (err) {
      setVoiceMessage(classifyMicError(err));
    }
  }

  function handleCancelRecording() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current) {
      recorderRef.current.cancel?.();
      recorderRef.current = null;
    }
    setIsRecording(false);
    setRecordSeconds(0);
  }

  async function handleImagePicked(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !onAnalyzeImage) return;

    setVoiceMessage("");
    setIsReadingImage(true);
    try {
      const compressed = await compressScreenshot(file);
      await onAnalyzeImage(compressed);
    } catch (err) {
      setVoiceMessage(
        err?.message || "Could not read screenshot. Please try pasting the text."
      );
    } finally {
      setIsReadingImage(false);
    }
  }

  const charCount = text.length;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-28 md:pb-10">
      {/* Hero */}
      <div className="hero-perspective text-center pt-2 sm:pt-4 space-y-3">
        <div className="flex justify-center">
          <GuardianShield3D riskScore={null} size="md" />
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-[#0E0E0F] border border-white/[0.08] px-4 py-1.5 text-xs font-medium text-[#D4D6DC]">
          <ShieldLogo size={15} className="text-white" />
          <span>{t(language, "heroBadge")}</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-light tracking-tight text-white">
          {t(language, "appName")}
        </h1>

        <p className="mx-auto max-w-xl text-sm sm:text-base text-[#9FA5B0] leading-relaxed">
          {t(language, "heroSubtitle")}
        </p>
      </div>

      {/* Main Input Card */}
      <GlassCard className="p-4 sm:p-8">
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="scam-input" className="text-sm sm:text-base font-medium text-white">
              {t(language, "inputLabel")}
            </label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9499A3]">
                {charCount.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()}
              </span>
              {charCount > 0 && !isAnalyzing && (
                <button
                  type="button"
                  onClick={() => onTextChange("")}
                  aria-label="Clear text"
                  className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] px-3 py-1.5 min-h-[48px] text-xs text-[#D4D6DC] cursor-pointer"
                >
                  <X size={13} />
                  {t(language, "clear")}
                </button>
              )}
            </div>
          </div>

          <textarea
            ref={textareaRef}
            id="scam-input"
            rows={5}
            maxLength={MAX_INPUT_CHARS}
            value={text}
            onFocus={() => {
              try {
                textareaRef.current?.scrollIntoView({
                  block: "nearest",
                  behavior: "smooth",
                });
              } catch {
                // Ignore
              }
            }}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder={t(language, "inputPlaceholder")}
            className="w-full rounded-2xl bg-[#070708] border border-white/[0.08] focus:border-white/35 focus:outline-none p-4 text-base sm:text-lg text-white placeholder:text-[#8E939D] leading-relaxed resize-y min-h-[150px]"
          />

          {/* Voice & Screenshot Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={handleStartRecording}
                  disabled={isTranscribing || isAnalyzing || isReadingImage}
                  className="tap-press inline-flex items-center gap-2 rounded-full bg-[#1B1B1E] hover:bg-[#252529] border border-white/[0.1] px-4 py-2.5 min-h-[48px] text-sm font-medium text-white transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Mic size={17} />
                  <span>
                    {isTranscribing ? t(language, "transcribing") : t(language, "recordVoice")}
                  </span>
                  <span className="text-xs text-[#9499A3]">{t(language, "maxSeconds")}</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={stopAndTranscribe}
                    className="tap-press inline-flex items-center gap-2 rounded-full bg-[#FF5A2C] text-black px-4 py-2.5 min-h-[48px] text-sm font-semibold cursor-pointer"
                  >
                    <Square size={15} fill="currentColor" />
                    <span>
                      Stop ({String(recordSeconds).padStart(2, "0")}s / {MAX_AUDIO_SECONDS}s)
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelRecording}
                    className="inline-flex items-center gap-1 rounded-full bg-white/[0.07] hover:bg-white/[0.12] px-4 py-2.5 min-h-[48px] text-xs font-medium text-[#D4D6DC] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {FEATURES.SCREENSHOT_INPUT && onAnalyzeImage && !isRecording && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    aria-label="Choose screenshot image"
                    onChange={handleImagePicked}
                    className="hidden"
                  />
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    aria-label="Capture photo with camera"
                    onChange={handleImagePicked}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isTranscribing || isAnalyzing || isReadingImage}
                    className="tap-press inline-flex items-center gap-2 rounded-full bg-[#1B1B1E] hover:bg-[#252529] border border-white/[0.1] px-4 py-2.5 min-h-[48px] text-sm font-medium text-white transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <ImagePlus size={17} />
                    <span>
                      {isReadingImage ? "Reading image..." : t(language, "uploadScreenshot")}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    disabled={isTranscribing || isAnalyzing || isReadingImage}
                    aria-label="Take photo of screen or letter"
                    title="Take photo with camera"
                    className="tap-press md:hidden inline-flex items-center justify-center rounded-full bg-[#1B1B1E] hover:bg-[#252529] border border-white/[0.1] w-12 h-12 text-white transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Camera size={18} />
                  </button>
                </>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs text-[#9499A3]">
              <Lock size={13} />
              <span>{t(language, "privacyAudio")}</span>
            </div>
          </div>

          {voiceMessage && (
            <p
              role="status"
              className="rounded-xl bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5 text-sm text-[#D4D6DC]"
            >
              {voiceMessage}
            </p>
          )}

          {/* 4 Hardcoded Samples */}
          <div className="space-y-2.5 pt-1">
            <p className="text-xs font-medium uppercase tracking-wider text-[#9499A3]">
              {t(language, "trySample")}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SAMPLE_MESSAGES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => onTextChange(sample.text)}
                  className="tap-press flex items-center justify-between gap-3 rounded-2xl bg-[#0A0A0B] hover:bg-[#141416] border border-white/[0.07] hover:border-white/[0.16] px-4 py-3 min-h-[52px] text-left transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">
                      {sample.id}. {sample.label}
                    </div>
                    <div className="text-xs text-[#9499A3] truncate">{sample.tag}</div>
                  </div>
                  <span className="shrink-0 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-[#D4D6DC]">
                    {t(language, "load")}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#FF5A2C]/10 border border-[#FF5A2C]/40 p-4 text-sm text-white"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle size={18} className="shrink-0 text-[#FF5A2C] mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white text-black px-5 py-2.5 min-h-[48px] text-sm font-semibold shrink-0 cursor-pointer"
              >
                <RefreshCw size={15} />
                {t(language, "retry")}
              </button>
            </div>
          )}

          {/* Primary CTA (sticky above mobile tab bar unless virtual keyboard is open) */}
          <div
            className={`${
              keyboardOpen ? "static" : "sticky bottom-[76px] md:static"
            } z-30 pt-1`}
          >
            <button
              type="button"
              onClick={() => onAnalyze(text)}
              disabled={isAnalyzing || isRecording || isTranscribing || !text.trim()}
              className="tap-press w-full flex items-center justify-center gap-2.5 rounded-full bg-white hover:bg-[#EAECEF] disabled:bg-white/25 disabled:text-black/60 text-black font-semibold text-base sm:text-lg min-h-[54px] px-6 shadow-[0_12px_32px_rgba(0,0,0,0.65)] transition-all cursor-pointer"
            >
              <span>{isAnalyzing ? t(language, "checking") : t(language, "checkNow")}</span>
              {!isAnalyzing && <ArrowRight size={19} />}
            </button>
          </div>
        </div>
      </GlassCard>

      {/* Live Sequential Pipeline Skeleton while AI runs */}
      {isAnalyzing && (
        <GlassCard className="p-5 sm:p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-white">
                {t(language, "scanningTitle")}
              </span>
              <span className="text-xs text-[#9499A3]">{t(language, "scanningSubtitle")}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              {PIPELINE_STAGES.map((stage, idx) => {
                const isLit = idx <= activeScanStage;
                return (
                  <div
                    key={stage.id}
                    className={`rounded-2xl border p-3.5 transition-all duration-300 ${
                      isLit
                        ? "border-white/50 bg-white/[0.06] animate-scan-node"
                        : "border-white/[0.06] bg-[#0B0B0C]"
                    }`}
                  >
                    <div className="text-[11px] uppercase tracking-wider text-[#9499A3]">
                      0{idx + 1}
                    </div>
                    <div className="text-sm font-medium text-white mt-0.5">
                      {stage.shortLabel}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </GlassCard>
      )}

      {canInstall && onInstallClick && (
        <div className="flex justify-center min-[400px]:hidden">
          <button
            type="button"
            onClick={onInstallClick}
            className="inline-flex items-center gap-2 rounded-full bg-white/[0.09] border border-white/[0.12] px-5 py-2.5 min-h-[48px] text-sm font-medium text-white cursor-pointer"
          >
            <Download size={16} />
            <span>{t(language, "installApp")}</span>
          </button>
        </div>
      )}

      {iosHint && (
        <p className="text-center text-xs text-[#9499A3] px-4">
          iPhone tip: tap Safari&apos;s Share button and choose &ldquo;Add to Home Screen&rdquo;
          to keep HangUp one tap away.
        </p>
      )}
    </div>
  );
}
