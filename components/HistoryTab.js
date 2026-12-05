"use client";

import {
  AlertOctagon,
  AlertTriangle,
  ChevronRight,
  Clock,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { getVerdictTheme } from "@/lib/severity";
import GlassCard from "./GlassCard";

export default function HistoryTab({
  history,
  onSelectEntry,
  onClearHistory,
  onGoToCheck,
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-28 md:pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-white">
            Session history
          </h1>
          <p className="text-sm text-[#9499A3]">
            Kept in memory only for this session. Nothing is saved to any server
            or database.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="self-start inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.08] px-4 py-2 min-h-[44px] text-xs font-medium text-[#E4E4E7] cursor-pointer"
          >
            <Trash2 size={14} />
            <span>Clear session</span>
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <GlassCard className="p-8 text-center space-y-4" interactive={false}>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.07] text-white">
            <Clock size={22} />
          </div>
          <h2 className="text-xl font-medium text-white">No checks in this session</h2>
          <p className="text-sm sm:text-base text-[#9499A3] max-w-md mx-auto">
            Each message you check appears here temporarily so you can reopen its
            Victim View and Evidence anytime during this visit.
          </p>
          <button
            type="button"
            onClick={onGoToCheck}
            className="inline-flex items-center justify-center rounded-full bg-white text-black font-semibold px-6 py-3 min-h-[48px] cursor-pointer"
          >
            Check a message
          </button>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {history.map((entry) => {
            const theme = getVerdictTheme(entry.result);
            const Icon =
              theme.level === "RED"
                ? AlertOctagon
                : theme.level === "AMBER"
                  ? AlertTriangle
                  : ShieldCheck;

            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelectEntry(entry)}
                className="tap-press w-full text-left rounded-[24px] bg-gradient-to-b from-[#0E0E0F] to-[#161617] hover:border-white/20 border border-white/[0.06] p-5 transition-all cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${theme.badgeBg}`}
                      >
                        <Icon size={13} />
                        {theme.chipLabel} · {entry.result.risk_score}/100
                      </span>
                      <span className="text-xs text-[#9499A3]">
                        {entry.timestamp}
                      </span>
                    </div>

                    <div className="text-base sm:text-lg font-medium text-white truncate">
                      {entry.result.scam_type}
                    </div>

                    <p className="text-sm text-[#9499A3] line-clamp-1">
                      {entry.text}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {(entry.result.stage_reached || []).map((stage) => (
                        <span
                          key={stage}
                          className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] text-[#D4D6DC]"
                        >
                          {stage}
                        </span>
                      ))}
                      <span className="rounded-full bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-[#9499A3]">
                        {entry.result.analysis_mode}
                      </span>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 text-sm font-medium text-white shrink-0">
                    <span>Reopen</span>
                    <ChevronRight size={17} />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
