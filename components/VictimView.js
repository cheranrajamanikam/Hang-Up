"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  FileSearch,
  MessageSquareQuote,
  PhoneCall,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  CRITICAL_INTERVENTION_THRESHOLD,
  FEATURES,
  SUPPORTED_LANGUAGES,
} from "@/lib/config";
import { t } from "@/lib/i18n";
import { getVerdictTheme } from "@/lib/severity";
import { getFamilyPhone, getFamilySafeWord, saveFamilyPhone } from "@/lib/storage";
import AppendContextCard from "./AppendContextCard";
import GlassCard from "./GlassCard";
import GuardianShield3D from "./GuardianShield3D";
import LinksCard from "./LinksCard";

export default function VictimView({
  result,
  language = "en-IN",
  onOpenEvidence,
  onNewCheck,
  onAppendContext,
  isUpdating = false,
}) {
  const [selectedLang, setSelectedLang] = useState(language);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakNote, setSpeakNote] = useState("");
  const [translatedText, setTranslatedText] = useState("");

  const [showSayThis, setShowSayThis] = useState(false);
  const [showFamilyBox, setShowFamilyBox] = useState(false);
  const [showReportBox, setShowReportBox] = useState(false);
  const [reportAnswer, setReportAnswer] = useState(null); // "YES" | "NO" | null

  const [familyPhone, setFamilyPhone] = useState("");
  const [familySafeWord, setFamilySafeWord] = useState("");
  const [copiedScript, setCopiedScript] = useState(false);

  const [interventionDismissed, setInterventionDismissed] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    setSelectedLang(language);
  }, [language]);

  useEffect(() => {
    setFamilyPhone(getFamilyPhone());
    setFamilySafeWord(getFamilySafeWord());
    setInterventionDismissed(false);
    setShowSayThis(false);
    setShowFamilyBox(false);
    setShowReportBox(false);
    setReportAnswer(null);
    setTranslatedText("");
    setSpeakNote("");
  }, [result]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!result) return null;

  const theme = getVerdictTheme(result);
  const isCriticalIntervention =
    Number(result.risk_score ?? 0) >= CRITICAL_INTERVENTION_THRESHOLD &&
    !interventionDismissed;

  const BannerIcon =
    theme.level === "RED"
      ? AlertOctagon
      : theme.level === "AMBER"
        ? AlertTriangle
        : ShieldCheck;

  function stopPlayback() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }

  function speakWithBrowser(textToSpeak, speechLang = "en-IN") {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeakNote("Audio playback is not supported on this browser.");
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = speechLang;
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => {
      setIsSpeaking(false);
      setSpeakNote("Could not play audio on this device.");
    };
    window.speechSynthesis.speak(utterance);
  }

  async function handleReadAloud() {
    if (isSpeaking) {
      stopPlayback();
      return;
    }

    setIsSpeaking(true);
    setSpeakNote("");

    // English (Canada) uses browser speechSynthesis directly with lang="en-CA"
    if (selectedLang === "en-CA") {
      setTranslatedText("");
      speakWithBrowser(result.main_instruction, "en-CA");
      return;
    }

    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: result.main_instruction,
          language: selectedLang,
        }),
      });
      const data = await res.json();

      if (data?.available && data?.audioBase64) {
        if (data.translatedText && selectedLang !== "en-IN") {
          setTranslatedText(data.translatedText);
        } else {
          setTranslatedText("");
        }

        const audio = new Audio(
          `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`
        );
        audioRef.current = audio;
        audio.onended = () => setIsSpeaking(false);
        audio.onerror = () => speakWithBrowser(result.main_instruction, selectedLang);
        await audio.play();
        return;
      }

      if (selectedLang !== "en-IN") {
        setSpeakNote("Regional voice unavailable right now. Playing browser voice.");
      }
      speakWithBrowser(result.main_instruction, selectedLang);
    } catch {
      if (selectedLang !== "en-IN") {
        setSpeakNote("Regional voice unavailable right now. Playing browser voice.");
      }
      speakWithBrowser(result.main_instruction, selectedLang);
    }
  }

  function buildWhatsAppUrl() {
    const cleaned = familyPhone.replace(/[^\d]/g, "");
    const message = encodeURIComponent(result.family_alert || "");
    return cleaned
      ? `https://wa.me/${cleaned}?text=${message}`
      : `https://wa.me/?text=${message}`;
  }

  async function handleCopyScript() {
    try {
      await navigator.clipboard.writeText(result.say_this || "");
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      // Clipboard blocked; user can still read script directly
    }
  }

  function renderReadAloudBar() {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="victim-lang-select" className="sr-only">
            Choose language for Read it aloud
          </label>
          <select
            id="victim-lang-select"
            value={selectedLang}
            onChange={(e) => {
              setSelectedLang(e.target.value);
              stopPlayback();
            }}
            className="rounded-full bg-[#1C1C1F] border border-white/15 px-4 py-2.5 min-h-[48px] text-base text-white focus:outline-none focus:border-white/40 cursor-pointer"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code} className="bg-[#121214]">
                {lang.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleReadAloud}
            className="tap-press inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-white text-black hover:bg-[#EAECEF] px-4 sm:px-5 py-2.5 min-h-[48px] text-[15px] sm:text-base font-semibold transition-colors cursor-pointer"
          >
            {isSpeaking ? <VolumeX size={19} className="shrink-0" /> : <Volume2 size={19} className="shrink-0" />}
            <span>{isSpeaking ? t(language, "stopReading") : t(language, "readAloud")}</span>
          </button>
        </div>

        {speakNote && <p className="text-sm text-[#D4D6DC]">{speakNote}</p>}
      </div>
    );
  }

  function renderThreeActionButtons() {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Button 1: What to say */}
          <button
            type="button"
            onClick={() => setShowSayThis((v) => !v)}
            className={`tap-press flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-4 min-h-[58px] text-[18px] font-semibold transition-colors cursor-pointer ${
              showSayThis
                ? "bg-white text-black border-white"
                : "bg-[#19191C] hover:bg-[#232327] text-white border-white/15"
            }`}
          >
            <MessageSquareQuote size={20} />
            <span>{t(language, "whatToSay")}</span>
          </button>

          {/* Button 2: Alert my family */}
          <button
            type="button"
            onClick={() => setShowFamilyBox((v) => !v)}
            className={`tap-press flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-4 min-h-[58px] text-[18px] font-semibold transition-colors cursor-pointer ${
              showFamilyBox
                ? "bg-white text-black border-white"
                : "bg-[#19191C] hover:bg-[#232327] text-white border-white/15"
            }`}
          >
            <Share2 size={20} />
            <span>{t(language, "alertFamily")}</span>
          </button>

          {/* Button 3: Report it */}
          <button
            type="button"
            onClick={() => setShowReportBox((v) => !v)}
            className={`tap-press flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-4 min-h-[58px] text-[18px] font-semibold transition-colors cursor-pointer ${
              showReportBox
                ? "bg-white text-black border-white"
                : "bg-[#19191C] hover:bg-[#232327] text-white border-white/15"
            }`}
          >
            <ShieldAlert size={20} />
            <span>{t(language, "reportIt")}</span>
          </button>
        </div>

        {/* Panel 1: What to say */}
        {showSayThis && (
          <div className="rounded-2xl bg-[#101012] border border-white/15 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[18px] font-semibold text-white">
                Read this out loud, then end the call:
              </h3>
              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 px-3.5 py-2 text-sm font-medium text-white cursor-pointer"
              >
                {copiedScript ? <Check size={15} /> : <Copy size={15} />}
                <span>{copiedScript ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <p className="text-[20px] leading-relaxed font-medium text-white bg-black/40 rounded-xl p-4 border border-white/10">
              &ldquo;{result.say_this}&rdquo;
            </p>
            {FEATURES.FAMILY_SAFE_WORD && (
              <p className="text-base text-[#D4D6DC]">
                If they claim to be family: <strong>Ask them for our family safe word.</strong>
                {familySafeWord ? " (You have a safe word saved on this device—never say it first.)" : ""}
              </p>
            )}
          </div>
        )}

        {/* Panel 2: Alert my family */}
        {showFamilyBox && (
          <div className="rounded-2xl bg-[#101012] border border-white/15 p-5 space-y-4">
            <h3 className="text-[18px] font-semibold text-white">
              Send a WhatsApp alert to family (you control when to send)
            </h3>
            <div className="space-y-2">
              <label
                htmlFor="family-phone-input"
                className="block text-base text-[#D4D6DC]"
              >
                Optional: Save family WhatsApp number (with country code, e.g. 919876543210)
              </label>
              <input
                id="family-phone-input"
                type="tel"
                inputMode="numeric"
                value={familyPhone}
                onChange={(e) => {
                  setFamilyPhone(e.target.value);
                  saveFamilyPhone(e.target.value);
                }}
                placeholder="91XXXXXXXXXX (optional)"
                className="w-full rounded-xl bg-black/50 border border-white/15 px-4 py-3 text-[18px] text-white placeholder:text-[#8E939D] focus:outline-none focus:border-white/40"
              />
            </div>

            <p className="text-base text-[#D4D6DC] bg-black/40 rounded-xl p-3.5 border border-white/10">
              {result.family_alert}
            </p>

            <a
              href={buildWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="tap-press inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#22C55E] text-black font-semibold text-[18px] px-6 py-3.5 min-h-[52px]"
            >
              <span>Open WhatsApp message</span>
              <ExternalLink size={18} />
            </a>
            <p className="text-sm text-[#B4B8C2]">
              Nothing is sent automatically. WhatsApp opens with this message ready
              for you to review and tap Send.
            </p>
          </div>
        )}

        {/* Panel 3: Report it */}
        {showReportBox && (
          <div className="rounded-2xl bg-[#101012] border border-white/15 p-5 space-y-4">
            <h3 className="text-[20px] font-semibold text-white">
              Did you lose money or share bank / OTP details?
            </h3>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setReportAnswer("YES")}
                className={`tap-press rounded-full px-6 py-3 min-h-[48px] text-[18px] font-semibold border cursor-pointer ${
                  reportAnswer === "YES"
                    ? "bg-[#FF5A2C] text-white border-[#FF5A2C]"
                    : "bg-[#1A1A1D] text-white border-white/20 hover:bg-[#242428]"
                }`}
              >
                YES — I lost money / shared details
              </button>
              <button
                type="button"
                onClick={() => setReportAnswer("NO")}
                className={`tap-press rounded-full px-6 py-3 min-h-[48px] text-[18px] font-semibold border cursor-pointer ${
                  reportAnswer === "NO"
                    ? "bg-white text-black border-white"
                    : "bg-[#1A1A1D] text-white border-white/20 hover:bg-[#242428]"
                }`}
              >
                NO — I did not pay or share
              </button>
            </div>

            {reportAnswer === "YES" && (
              <div className="rounded-xl bg-[#FF5A2C]/12 border border-[#FF5A2C]/40 p-4 space-y-3 text-[18px] text-white">
                <p className="font-semibold">Act right now to freeze the transfer:</p>
                <ol className="list-decimal list-inside space-y-2 text-[#F5F5F7]">
                  <li>
                    Call <strong>1930</strong> immediately (National Cyber Crime
                    Helpline).
                  </li>
                  <li>
                    File a complaint at{" "}
                    <a
                      href="https://cybercrime.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-semibold"
                    >
                      cybercrime.gov.in
                    </a>
                    .
                  </li>
                  <li>
                    Call your bank&apos;s official number on your card to freeze your
                    account/UPI immediately.
                  </li>
                </ol>
                <div className="flex flex-wrap gap-3 pt-1">
                  <a
                    href="tel:1930"
                    className="inline-flex items-center gap-2 rounded-full bg-white text-black font-semibold px-5 py-3 min-h-[48px] text-base"
                  >
                    <PhoneCall size={18} />
                    Call 1930 now
                  </a>
                  <a
                    href="https://cybercrime.gov.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-white/15 text-white font-semibold px-5 py-3 min-h-[48px] text-base"
                  >
                    Open cybercrime.gov.in
                    <ExternalLink size={16} />
                  </a>
                </div>
              </div>
            )}

            {reportAnswer === "NO" && (
              <div className="rounded-xl bg-white/[0.05] border border-white/15 p-4 space-y-3 text-[18px] text-white">
                <p>
                  Report the caller&apos;s phone number or SMS on{" "}
                  <strong>Chakshu</strong> at Sanchar Saathi so telecom authorities
                  can block it:
                </p>
                <a
                  href="https://sancharsaathi.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-white text-black font-semibold px-5 py-3 min-h-[48px] text-base"
                >
                  Report on Chakshu (sancharsaathi.gov.in)
                  <ExternalLink size={16} />
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const localizedBannerTitle =
    theme.level === "RED"
      ? t(language, "bannerScam")
      : theme.level === "AMBER"
        ? t(language, "bannerCareful")
        : t(language, "bannerNoStrong");

  return (
    <>
      {/* Full-screen Red Intervention Overlay when risk_score >= 85 */}
      {isCriticalIntervention && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hangup-intervention-title"
          className="fixed inset-0 z-50 overflow-y-auto bg-gradient-to-b from-[#3A0C05] via-[#1B0704] to-[#050505] px-4 py-6 sm:p-8 safe-top safe-bottom"
        >
          <div className="mx-auto max-w-3xl space-y-6 pb-10">
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FF5A2C] text-white px-4 py-2 text-sm sm:text-base font-bold uppercase tracking-wide">
                <AlertOctagon size={20} />
                <span>{t(language, "highScamDanger")}</span>
              </div>
              <button
                type="button"
                onClick={() => setInterventionDismissed(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-4 py-2.5 min-h-[48px] text-sm font-medium text-white cursor-pointer"
              >
                <X size={16} />
                <span>{t(language, "iHungUp")}</span>
              </button>
            </div>

            <div className="rounded-[28px] border-2 border-[#FF5A2C] bg-black/50 p-6 sm:p-8 space-y-5">
              <h1
                id="hangup-intervention-title"
                className="text-4xl sm:text-6xl font-bold tracking-tight text-[#FF5A2C]"
              >
                {t(language, "hangUpNow")}
              </h1>

              <p className="text-2xl sm:text-3xl font-semibold text-white leading-snug">
                {result.main_instruction}
              </p>

              <p className="text-[18px] text-[#F5F5F7] leading-relaxed">
                {t(language, "cannotEndCallNote")}
              </p>

              {renderReadAloudBar()}

              {translatedText && (
                <p className="rounded-xl bg-white/10 px-4 py-3 text-[18px] text-white">
                  {translatedText}
                </p>
              )}

              <div className="rounded-2xl bg-[#1A0D0A] border border-[#FF5A2C]/40 p-4 space-y-2">
                <div className="text-sm uppercase tracking-wider font-semibold text-[#FF8C6B]">
                  {t(language, "sayExcuseHeading")}
                </div>
                <p className="text-[20px] font-medium text-white">
                  &ldquo;{result.say_this}&rdquo;
                </p>
              </div>
            </div>

            {renderThreeActionButtons()}
          </div>
        </div>
      )}

      {/* Calm Default Victim View (No KPIs, donuts, or jargon) */}
      <div className="mx-auto max-w-3xl space-y-6 pb-28 md:pb-10">
        <div className="flex justify-center">
          <GuardianShield3D
            riskScore={result.risk_score}
            verdict={result.verdict}
            pulseKey={`${result.verdict}:${result.risk_score}`}
            size="sm"
          />
        </div>

        {/* Full-width Severity Banner */}
        <div
          role="status"
          className={`rounded-[28px] border p-6 sm:p-8 space-y-5 ${theme.bannerClass}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-base font-bold tracking-wide border bg-black/35 border-white/15 text-white">
              <BannerIcon size={22} style={{ color: theme.accentHex }} />
              <span>{localizedBannerTitle}</span>
            </div>

            <button
              type="button"
              onClick={onNewCheck}
              className="rounded-full bg-white/[0.08] hover:bg-white/[0.15] px-4 py-2 min-h-[44px] text-sm font-medium text-white cursor-pointer"
            >
              {t(language, "checkAnother")}
            </button>
          </div>

          {/* ONE large instruction sentence */}
          <h2 className="text-2xl sm:text-4xl font-semibold text-white leading-snug">
            {result.main_instruction}
          </h2>

          {/* Plain Why (max 3 short sentences, min 18px) */}
          <div className="space-y-2">
            <div className="text-sm font-semibold uppercase tracking-wider text-[#B4B8C2]">
              {t(language, "whyHeading")}
            </div>
            <p className="text-[18px] sm:text-[20px] text-[#F5F5F7] leading-relaxed">
              {result.why_simple}
            </p>
          </div>

          {renderReadAloudBar()}

          {translatedText && (
            <div className="rounded-2xl bg-black/35 border border-white/10 p-4 text-[18px] text-white">
              {translatedText}
            </div>
          )}
        </div>

        {/* Three Big Action Buttons */}
        <GlassCard className="p-5 sm:p-7" interactive={false}>
          {renderThreeActionButtons()}
        </GlassCard>

        {/* Extracted Screenshot Text Review */}
        {result.extracted_text && (
          <GlassCard className="p-5 sm:p-6 space-y-2" interactive={false}>
            <div className="text-sm font-semibold uppercase tracking-wider text-[#B4B8C2]">
              Text read from screenshot (review)
            </div>
            <p className="text-base text-[#E4E4E7] whitespace-pre-wrap bg-black/40 rounded-xl p-4 border border-white/10">
              {result.extracted_text}
            </p>
          </GlassCard>
        )}

        {/* Heuristic Link Checker */}
        <LinksCard links={result.links} language={language} />

        {/* Add what they said next */}
        <AppendContextCard
          onAppend={onAppendContext}
          isUpdating={isUpdating}
          language={language}
        />

        {/* Simple navigation link to Evidence tab */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2">
          <p className="text-base text-[#B4B8C2]">{result.uncertainty}</p>
          <button
            type="button"
            onClick={onOpenEvidence}
            className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#161618] hover:bg-[#222226] border border-white/15 px-5 py-3 min-h-[48px] text-base font-medium text-white cursor-pointer"
          >
            <FileSearch size={18} />
            <span>{t(language, "showHowDecided")}</span>
          </button>
        </div>
      </div>
    </>
  );
}
