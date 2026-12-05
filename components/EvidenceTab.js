/**
 * Glass-console Evidence view featuring KPI metrics, Guardian Shield 3D, flippable Script Tracker, and highlighted verbatim quotes.
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Cpu,
  Info,
  Play,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { PIPELINE_STAGES } from "@/lib/config";
import { t } from "@/lib/i18n";
import { getTacticSeverityStyle, getVerdictTheme, SEVERITY_COLORS } from "@/lib/severity";
import AppendContextCard from "./AppendContextCard";
import GlassCard from "./GlassCard";
import GuardianShield3D from "./GuardianShield3D";
import LinksCard from "./LinksCard";

const SEVERITY_ORDER = ["Critical", "High", "Medium", "Low"];

const STAGE_SEVERITY_HEX = {
  contact: SEVERITY_COLORS.Low,
  authority: SEVERITY_COLORS.Medium,
  fear: SEVERITY_COLORS.High,
  isolation: SEVERITY_COLORS.Critical,
  payment: SEVERITY_COLORS.Critical,
};

/**
 * Splits `text` into plain segments and matched verbatim tactic quote segments.
 */
function buildHighlightedSegments(text, tactics) {
  if (!text) return [{ text: "", tactic: null }];
  if (!Array.isArray(tactics) || tactics.length === 0) {
    return [{ text, tactic: null }];
  }

  const spans = [];
  for (const tactic of tactics) {
    if (!tactic?.quote) continue;
    const idx = text.indexOf(tactic.quote);
    if (idx === -1) continue;
    spans.push({
      start: idx,
      end: idx + tactic.quote.length,
      tactic,
    });
  }

  spans.sort((a, b) => a.start - b.start || b.end - a.end);

  const merged = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start < cursor) continue;
    if (span.start > cursor) {
      merged.push({ text: text.slice(cursor, span.start), tactic: null });
    }
    merged.push({
      text: text.slice(span.start, span.end),
      tactic: span.tactic,
    });
    cursor = span.end;
  }

  if (cursor < text.length) {
    merged.push({ text: text.slice(cursor), tactic: null });
  }

  return merged.length > 0 ? merged : [{ text, tactic: null }];
}

/**
 * Computes cumulative 5-point risk progression across the 5 script stages for the sparkline.
 */
function buildSparklinePoints(stageReached, riskScore) {
  const reached = new Set(Array.isArray(stageReached) ? stageReached : []);
  const target = Math.max(0, Math.min(100, Number(riskScore || 0)));
  const rawWeights = PIPELINE_STAGES.map((stage, idx) =>
    reached.has(stage.id) ? (idx + 1) * 20 : 6
  );

  let cumulative = 0;
  const maxWeight = rawWeights.reduce((a, b) => a + b, 0) || 1;
  const points = rawWeights.map((w, idx) => {
    cumulative += w;
    const scaled =
      target === 0 ? 4 : Math.round((cumulative / maxWeight) * Math.max(10, target));
    return {
      x: 16 + idx * 47,
      y: Math.max(10, Math.min(54, 56 - Math.round((scaled / 100) * 44))),
      label: PIPELINE_STAGES[idx].shortLabel,
      value: scaled,
    };
  });
  return points;
}

export default function EvidenceTab({
  result,
  language = "en-IN",
  inputText,
  onBackToVictim,
  onGoToCheck,
  onAppendContext,
  isUpdating = false,
}) {
  const [selectedTacticIdx, setSelectedTacticIdx] = useState(null);
  const [hoveredTacticIdx, setHoveredTacticIdx] = useState(null);
  const [replayStep, setReplayStep] = useState(-1);
  const [flippedStages, setFlippedStages] = useState({});

  function toggleStageFlip(stageId) {
    setFlippedStages((prev) => ({ ...prev, [stageId]: !prev[stageId] }));
  }

  useEffect(() => {
    if (replayStep < 0) return undefined;
    if (replayStep >= PIPELINE_STAGES.length) {
      const doneTimer = setTimeout(() => setReplayStep(-1), 450);
      return () => clearTimeout(doneTimer);
    }
    const timer = setTimeout(() => setReplayStep((s) => s + 1), 380);
    return () => clearTimeout(timer);
  }, [replayStep]);

  const segments = useMemo(
    () => buildHighlightedSegments(inputText, result?.tactics),
    [inputText, result?.tactics]
  );

  if (!result) {
    return (
      <div className="mx-auto max-w-3xl pb-28 md:pb-10">
        <GlassCard className="p-8 text-center space-y-4" interactive={false}>
          <h2 className="text-2xl font-semibold text-white">No check run yet</h2>
          <p className="text-base text-[#B4B8C2]">
            Paste a suspicious call transcript or message in Check first to inspect evidence,
            script stages, and verbatim highlights.
          </p>
          <button
            type="button"
            onClick={onGoToCheck}
            className="inline-flex items-center justify-center rounded-full bg-white text-black font-semibold px-6 py-3 min-h-[48px] cursor-pointer"
          >
            Go to Check
          </button>
        </GlassCard>
      </div>
    );
  }

  const theme = getVerdictTheme(result);
  const tactics = Array.isArray(result.tactics) ? result.tactics : [];
  const reachedSet = new Set(Array.isArray(result.stage_reached) ? result.stage_reached : []);

  // Determine the next predicted stage index (first stage not yet reached)
  const nextStageIndex = PIPELINE_STAGES.findIndex((s) => !reachedSet.has(s.id));
  const predictedStageObj =
    nextStageIndex >= 0
      ? PIPELINE_STAGES[nextStageIndex]
      : PIPELINE_STAGES[PIPELINE_STAGES.length - 1];

  const sparkPoints = buildSparklinePoints(result.stage_reached, result.risk_score);
  const sparkPath = sparkPoints
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x} ${pt.y}`)
    .join(" ");

  // Confidence ring SVG geometry
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const confPct = Math.max(0, Math.min(100, Number(result.confidence || 0)));
  const confDashOffset = circumference * (1 - confPct / 100);

  // Evidence severity breakdown for ring donut
  const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const t of tactics) {
    const key = SEVERITY_ORDER.includes(t.severity) ? t.severity : "Medium";
    counts[key] += 1;
  }
  const totalFlags = tactics.length;
  const breakdownItems = SEVERITY_ORDER.map((sev) => ({
    label: sev,
    count: counts[sev],
    pct: totalFlags > 0 ? Math.round((counts[sev] / totalFlags) * 100) : 0,
    color: SEVERITY_COLORS[sev],
  }));

  let runningOffset = 0;
  const donutSegments =
    totalFlags > 0
      ? breakdownItems
          .filter((item) => item.count > 0)
          .map((item) => {
            const len = (item.count / totalFlags) * circumference;
            const seg = {
              ...item,
              dashArray: `${len} ${circumference - len}`,
              dashOffset: -runningOffset,
            };
            runningOffset += len;
            return seg;
          })
      : [];

  const activePopoverIdx = selectedTacticIdx !== null ? selectedTacticIdx : hoveredTacticIdx;

  const VerdictIcon =
    theme.level === "RED"
      ? AlertOctagon
      : theme.level === "AMBER"
        ? AlertTriangle
        : ShieldCheck;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-28 md:pb-10">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToVictim}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] hover:bg-[#1E1E22] border border-white/[0.08] px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
            >
              <ArrowLeft size={14} />
              {t(language, "backToVictim")}
            </button>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/[0.08] px-3 py-1.5 text-xs text-[#D4D6DC]">
              <Cpu size={13} />
              <span>
                {t(language, "analysisMode")}: {result.analysis_mode}
              </span>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-white pt-1">
            {t(language, "evidenceTitle")}
          </h1>
          <p className="text-sm text-[#9499A3]">
            Classification: <span className="text-white font-medium">{result.scam_type}</span>
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold self-start ${theme.badgeBg}`}
        >
          <VerdictIcon size={16} />
          <span>{theme.bannerTitle}</span>
        </div>
      </div>

      {/* KPI Row + 3D Guardian Shield Companion */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-9 flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 md:mx-0 md:px-0 pb-2 md:pb-0 thin-scroll">
          {/* (a) Risk Score + Sparkline */}
          <GlassCard
            tintHex={theme.accentHex}
            className="min-w-[270px] sm:min-w-[290px] md:min-w-0 snap-center p-6 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[#9499A3]">
                Risk score
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${theme.badgeBg}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${theme.dotClass}`} />
                {theme.chipLabel}
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-5xl sm:text-[54px] font-light tracking-tight text-white leading-none">
                {result.risk_score}
              </span>
              <span className="text-sm text-[#9499A3]">/ 100</span>
            </div>

            <div className="mt-4">
              <svg
                viewBox="0 0 220 64"
                className="w-full h-16 overflow-visible"
                aria-label="Risk progression across scam stages"
              >
                <path
                  d={sparkPath}
                  fill="none"
                  stroke="rgba(255,255,255,0.65)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="animate-sparkline"
                />
                {sparkPoints.map((pt) => (
                  <circle
                    key={pt.label}
                    cx={pt.x}
                    cy={pt.y}
                    r="3.5"
                    fill="#FFFFFF"
                    stroke="#0E0E0F"
                    strokeWidth="1.5"
                  />
                ))}
              </svg>
            </div>
          </GlassCard>

          {/* (b) Red Flags Count Chip */}
          <GlassCard className="min-w-[270px] sm:min-w-[290px] md:min-w-0 snap-center p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[#9499A3]">
                Red flags found
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.07] border border-white/[0.08] px-2.5 py-0.5 text-xs text-[#D4D6DC]">
                <Activity size={12} />
                {reachedSet.size} / 5 stages
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-5xl sm:text-[54px] font-light tracking-tight text-white leading-none">
                {totalFlags}
              </span>
              <span className="text-sm text-[#9499A3]">
                {totalFlags === 1 ? "signal" : "signals"}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {reachedSet.size > 0 ? (
                PIPELINE_STAGES.filter((s) => reachedSet.has(s.id)).map((stage) => (
                  <span
                    key={stage.id}
                    className="rounded-full bg-[#1C1C1F] border border-white/[0.08] px-2.5 py-1 text-[11px] text-[#D4D6DC]"
                  >
                    {stage.shortLabel}
                  </span>
                ))
              ) : (
                <span className="rounded-full bg-[#22C55E]/15 border border-[#22C55E]/35 px-2.5 py-1 text-[11px] text-[#6EE7A0]">
                  No hook stages active
                </span>
              )}
            </div>
          </GlassCard>

          {/* (c) Confidence Ring Donut */}
          <GlassCard className="min-w-[270px] sm:min-w-[290px] md:min-w-0 snap-center p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[#9499A3]">
                Confidence
              </span>
              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] text-[#B4B8C2]">
                Model estimate
              </span>
            </div>

            <div className="mt-3 flex items-center justify-center">
              <div className="relative h-28 w-28 flex items-center justify-center">
                <svg viewBox="0 0 112 112" className="h-28 w-28 -rotate-90">
                  <defs>
                    <linearGradient id="whiteRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FFFFFF" />
                      <stop offset="100%" stopColor="#8E939D" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="9"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke="url(#whiteRingGrad)"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    style={{
                      "--dash-total": circumference,
                      "--dash-offset": confDashOffset,
                    }}
                    className="animate-donut"
                  />
                </svg>
                <span className="absolute text-3xl font-light text-white">{confPct}%</span>
              </div>
            </div>

            <p className="mt-2 text-xs text-center text-[#9499A3]">
              Signal certainty on text pattern
            </p>
          </GlassCard>

          {/* (d) Evidence Breakdown Ring Donut */}
          <GlassCard className="min-w-[270px] sm:min-w-[290px] md:min-w-0 snap-center p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[#9499A3]">
                Evidence breakdown
              </span>
              <span className="text-xs text-[#9499A3]">{totalFlags} total</span>
            </div>

            <div className="mt-2 flex flex-col gap-3">
              <div className="relative h-16 w-16 mx-auto shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 112 112" className="h-16 w-16 -rotate-90">
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="12"
                  />
                  {totalFlags > 0 ? (
                    donutSegments.map((seg) => (
                      <circle
                        key={seg.label}
                        cx="56"
                        cy="56"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="12"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                      />
                    ))
                  ) : (
                    <circle
                      cx="56"
                      cy="56"
                      r={radius}
                      fill="none"
                      stroke={SEVERITY_COLORS.Safe}
                      strokeWidth="12"
                      strokeDasharray={circumference}
                      style={{
                        "--dash-total": circumference,
                        "--dash-offset": 0,
                      }}
                      className="animate-donut"
                    />
                  )}
                </svg>
                <span className="absolute text-base font-light text-white">{totalFlags}</span>
              </div>

              <div className="w-full space-y-1 text-[11px]">
                {breakdownItems.map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[#D4D6DC]">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="text-[#9499A3] tabular-nums whitespace-nowrap">
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </GlassCard>
        </div>

        {/* 3D Guardian Shield beside KPIs */}
        <GlassCard
          tintHex={theme.accentHex}
          className="xl:col-span-3 p-5 flex flex-col items-center justify-between text-center"
          interactive={false}
        >
          <span className="text-xs font-medium uppercase tracking-wider text-[#9499A3]">
            Guardian Shield
          </span>
          <GuardianShield3D
            riskScore={result.risk_score}
            verdict={result.verdict}
            pulseKey={`${result.verdict}:${result.risk_score}`}
            size="md"
          />
          <span className="text-[11px] text-[#9499A3]">Drag to rotate · Risk glow live</span>
        </GlassCard>
      </div>

      {/* SIGNATURE FEATURE: SCRIPT TRACKER */}
      <GlassCard className="p-5 sm:p-7" interactive={false}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#9499A3]">
              <Sparkles size={13} className="text-white" />
              <span>Scam Script Tracker</span>
            </div>
            <h2 className="text-lg sm:text-xl font-medium text-white mt-0.5">
              Where this caller is inside the scam playbook
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setReplayStep(0)}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.08] px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
          >
            <Play size={12} />
            <span>Replay scan</span>
          </button>
        </div>

        {/* Desktop Horizontal Pipeline */}
        <div className="hidden md:block overflow-x-auto thin-scroll pb-2">
          <div className="min-w-[820px]">
            {/* Column Headers */}
            <div className="grid grid-cols-5 gap-3 mb-3 px-1">
              {PIPELINE_STAGES.map((stage) => (
                <div
                  key={stage.id}
                  className="text-center text-xs font-medium tracking-wide text-[#9499A3]"
                >
                  {stage.label}
                </div>
              ))}
            </div>

            {/* Rounded Nodes + Thin Gray Connector Lines + White Joint Dots */}
            <div className="flex items-stretch">
              {PIPELINE_STAGES.map((stage, idx) => {
                const isReached = reachedSet.has(stage.id);
                const isPredictedNext =
                  (nextStageIndex === idx ||
                    (nextStageIndex === -1 && idx === PIPELINE_STAGES.length - 1)) &&
                  result.risk_score >= 25;
                const isScanningLit = replayStep >= 0 && idx <= replayStep;
                const stageColor = STAGE_SEVERITY_HEX[stage.id];

                return (
                  <div key={stage.id} className="flex items-center flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleStageFlip(stage.id)}
                      aria-label={`Toggle details for ${stage.label}`}
                      className="tracker-flip-card flex-1 text-left cursor-pointer focus:outline-none"
                    >
                      <div
                        className={`tracker-flip-inner min-h-[126px] ${
                          flippedStages[stage.id] ? "is-flipped" : ""
                        }`}
                      >
                        {/* Front */}
                        <div
                          style={
                            isReached
                              ? {
                                  borderColor: `${stageColor}80`,
                                  backgroundImage: `radial-gradient(120% 80% at 50% 100%, ${stageColor}24 0%, transparent 70%), linear-gradient(180deg, #111113 0%, #17171A 100%)`,
                                }
                              : undefined
                          }
                          className={`tracker-flip-face absolute inset-0 rounded-2xl border p-4 flex flex-col justify-between ${
                            isScanningLit
                              ? "border-white/70 bg-white/[0.1] animate-scan-node"
                              : isReached
                                ? "text-white"
                                : isPredictedNext
                                  ? "border-white/40 bg-[#131316] animate-node-pulse"
                                  : "border-white/[0.07] bg-[#0B0B0C]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-[#9499A3]">
                              0{idx + 1}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                                isReached
                                  ? "bg-white/10 text-white"
                                  : isPredictedNext
                                    ? "bg-white text-black"
                                    : "bg-white/[0.04] text-[#9499A3]"
                              }`}
                            >
                              {isReached
                                ? "Detected"
                                : isPredictedNext
                                  ? "Likely Next"
                                  : "Unseen"}
                            </span>
                          </div>
                          <div className="mt-2">
                            <div className="text-sm font-semibold text-white">
                              {stage.label}
                            </div>
                            <p className="text-[11px] text-[#9499A3] leading-snug mt-1">
                              Tap to flip
                            </p>
                          </div>
                        </div>

                        {/* Back */}
                        <div className="tracker-flip-face tracker-flip-back absolute inset-0 rounded-2xl border border-white/20 bg-[#131316] p-3.5 flex flex-col justify-between">
                          <div className="text-[11px] font-semibold text-white">
                            {stage.label}
                          </div>
                          <p className="text-[11px] text-[#D4D6DC] leading-snug">
                            {stage.description}
                          </p>
                          <span className="text-[10px] text-[#9499A3]">Tap to return</span>
                        </div>
                      </div>
                    </button>

                    {idx < PIPELINE_STAGES.length - 1 && (
                      <div className="flex items-center w-6 shrink-0" aria-hidden="true">
                        <div className="h-[2px] flex-1 bg-white/15 rounded-full" />
                        <span className="h-2 w-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)] shrink-0" />
                        <div className="h-[2px] flex-1 bg-white/15 rounded-full" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile Vertical Stepper */}
        <div className="md:hidden space-y-0">
          {PIPELINE_STAGES.map((stage, idx) => {
            const isReached = reachedSet.has(stage.id);
            const isPredictedNext =
              (nextStageIndex === idx ||
                (nextStageIndex === -1 && idx === PIPELINE_STAGES.length - 1)) &&
              result.risk_score >= 25;
            const isScanningLit = replayStep >= 0 && idx <= replayStep;
            const stageColor = STAGE_SEVERITY_HEX[stage.id];

            return (
              <div key={stage.id} className="flex flex-col">
                <div
                  style={
                    isReached
                      ? {
                          borderColor: `${stageColor}80`,
                          backgroundImage: `radial-gradient(120% 80% at 50% 100%, ${stageColor}24 0%, transparent 70%), linear-gradient(180deg, #111113 0%, #17171A 100%)`,
                        }
                      : undefined
                  }
                  className={`rounded-2xl border p-4 transition-all ${
                    isScanningLit
                      ? "border-white/70 bg-white/[0.1] animate-scan-node"
                      : isReached
                        ? "text-white"
                        : isPredictedNext
                          ? "border-white/40 bg-[#131316] animate-node-pulse"
                          : "border-white/[0.07] bg-[#0B0B0C]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">
                      0{idx + 1}. {stage.label}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        isReached
                          ? "bg-white/10 text-white"
                          : isPredictedNext
                            ? "bg-white text-black"
                            : "bg-white/[0.05] text-[#9499A3]"
                      }`}
                    >
                      {isReached ? "Detected" : isPredictedNext ? "Likely Next" : "Unseen"}
                    </span>
                  </div>
                  <p className="text-xs text-[#9499A3] mt-1">{stage.description}</p>
                </div>

                {idx < PIPELINE_STAGES.length - 1 && (
                  <div className="flex flex-col items-center h-6" aria-hidden="true">
                    <div className="w-[2px] flex-1 bg-white/15" />
                    <span className="h-2 w-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
                    <div className="w-[2px] flex-1 bg-white/15" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Next Stage Prediction Callout */}
        <div className="mt-5 rounded-2xl bg-[#09090A] border border-white/[0.08] px-4 py-3.5 flex items-start gap-3">
          <span
            className="mt-1 h-2.5 w-2.5 rounded-full shrink-0"
            style={{
              backgroundColor:
                result.risk_score >= 50 ? SEVERITY_COLORS.High : SEVERITY_COLORS.Low,
            }}
          />
          <p className="text-sm sm:text-base text-[#E4E4E7]">
            <span className="font-semibold text-white">Next watch-out: </span>
            {result.risk_score >= 25
              ? (() => {
                  const pred = (
                    result.predicted_next || predictedStageObj.predictedPrompt
                  ).trim();
                  if (/^(the |they )/i.test(pred) || pred.length > 65 || pred.endsWith(".")) {
                    return pred;
                  }
                  return `They will probably ask you to ${pred} next.`;
                })()
              : "No active progression detected right now, but never share OTPs or click unverified links."}
          </p>
        </div>
      </GlassCard>

      {/* Verbatim Quote Highlights + Interactive Blurred Glass Popover */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassCard className="lg:col-span-7 p-6 space-y-4" interactive={false}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-medium text-white">
              Exact phrases spotted in the message
            </h2>
            <span className="text-xs text-[#9499A3]">Tap or hover a highlight</span>
          </div>

          <div className="rounded-2xl bg-[#070708] border border-white/[0.07] p-5 text-base sm:text-[17px] leading-8 text-[#E4E4E7]">
            {segments.map((seg, i) => {
              if (!seg.tactic) {
                return <span key={`plain-${i}`}>{seg.text}</span>;
              }
              const sevStyle = getTacticSeverityStyle(seg.tactic.severity);
              const tacticIndex = tactics.indexOf(seg.tactic);
              const isOpen = activePopoverIdx === tacticIndex;

              return (
                <span key={`quote-${i}`} className="relative inline-block">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedTacticIdx(
                        selectedTacticIdx === tacticIndex ? null : tacticIndex
                      )
                    }
                    onMouseEnter={() => setHoveredTacticIdx(tacticIndex)}
                    onMouseLeave={() => setHoveredTacticIdx(null)}
                    onFocus={() => setHoveredTacticIdx(tacticIndex)}
                    onBlur={() => setHoveredTacticIdx(null)}
                    className={`rounded px-1.5 py-0.5 font-medium transition-colors cursor-pointer ${sevStyle.highlightClass}`}
                  >
                    {seg.text}
                  </button>

                  {isOpen && (
                    <span
                      role="tooltip"
                      className="absolute left-0 top-full mt-2 z-30 w-64 sm:w-72 rounded-2xl bg-[#111114]/95 backdrop-blur-xl border border-white/15 p-3.5 shadow-2xl text-left block"
                    >
                      <span className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${sevStyle.pillClass}`}
                        >
                          {seg.tactic.severity}
                        </span>
                        {selectedTacticIdx === tacticIndex && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTacticIdx(null);
                            }}
                            aria-label="Close popover"
                            className="text-[#9499A3] hover:text-white cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </span>
                      <span className="block text-sm font-semibold text-white">
                        {seg.tactic.name}
                      </span>
                      <span className="block text-xs text-[#D4D6DC] mt-1 leading-relaxed">
                        {seg.tactic.why}
                      </span>
                    </span>
                  )}
                </span>
              );
            })}
          </div>

          {/* Uncertainty Line */}
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 flex items-start gap-2.5">
            <Info size={17} className="shrink-0 text-[#B4B8C2] mt-0.5" />
            <div className="text-sm text-[#D4D6DC]">
              <span className="font-semibold text-white">I&apos;m not sure about: </span>
              {result.uncertainty}
            </div>
          </div>
        </GlassCard>

        {/* Tactics List with Severity Pills */}
        <GlassCard className="lg:col-span-5 p-6 space-y-4" interactive={false}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium text-white">Tactics list</h2>
            <span className="text-xs text-[#9499A3]">{tactics.length} found</span>
          </div>

          {tactics.length === 0 ? (
            <div className="rounded-2xl bg-[#09090A] border border-white/[0.06] p-5 text-sm text-[#B4B8C2] flex items-start gap-2.5">
              <AlertCircle size={17} className="shrink-0 text-[#22C55E] mt-0.5" />
              <span>
                No manipulation phrases were matched verbatim. Always verify urgent money or
                account requests using a number you trust.
              </span>
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label="Tactics spotted list"
              className="space-y-3 max-h-[420px] overflow-y-auto pr-1 thin-scroll"
            >
              {tactics.map((tactic, idx) => {
                const sevStyle = getTacticSeverityStyle(tactic.severity);
                return (
                  <div
                    key={`${tactic.name}-${idx}`}
                    className="rounded-2xl bg-[#0A0A0B] border border-white/[0.07] p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{tactic.name}</span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${sevStyle.pillClass}`}
                      >
                        {tactic.severity}
                      </span>
                    </div>
                    <p className="text-xs text-[#D4D6DC] bg-white/[0.04] rounded-lg px-2.5 py-1.5 border border-white/[0.05]">
                      &ldquo;{tactic.quote}&rdquo;
                    </p>
                    <p className="text-xs text-[#B4B8C2] leading-relaxed">{tactic.why}</p>
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>
      </div>

      <LinksCard links={result.links} language={language} />

      <AppendContextCard
        onAppend={onAppendContext}
        isUpdating={isUpdating}
        language={language}
      />
    </div>
  );
}
