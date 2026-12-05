/**
 * History & Summary browser with type/risk filters, search, PDF (Noto Sans Indic fonts)/TXT/JSON downloads, and deletion controls.
 */
"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Clock,
  Download,
  FileJson,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  Radio,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { t } from "@/lib/i18n";
import { getVerdictTheme } from "@/lib/severity";
import GlassCard from "./GlassCard";
import SectionErrorBoundary from "./SectionErrorBoundary";

const TYPE_ICONS = {
  call: Radio,
  screenshot: ImageIcon,
  message: MessageSquare,
};

const TYPE_LABELS = {
  call: "Call",
  screenshot: "Screenshot",
  message: "Message",
};

export default function HistoryTab({
  history,
  language = "en-IN",
  user = null,
  onSelectEntry,
  onOpenEvidenceEntry,
  onDeleteEntry,
  onClearHistory,
  onGoToCheck,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState("");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((entry) => {
      const entryType = entry.type || "message";
      if (typeFilter !== "all" && entryType !== typeFilter) return false;

      const theme = getVerdictTheme(entry.result);
      if (severityFilter !== "all" && theme.level !== severityFilter) return false;

      if (!q) return true;
      const haystack = [
        entry.title,
        entry.text,
        entry.result?.scam_type,
        entry.result?.main_instruction,
        entry.result?.summary?.what_happened,
        entry.result?.summary?.tactics_summary,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [history, searchQuery, typeFilter, severityFilter]);

  const selectedEntry = useMemo(
    () => history.find((e) => e.id === selectedId) || null,
    [history, selectedId]
  );

  async function handleDownloadAllPdf() {
    if (filtered.length === 0 || isExportingPdf) return;
    setIsExportingPdf(true);
    setExportError("");
    try {
      const { downloadEntriesPdf } = await import("@/lib/export");
      await downloadEntriesPdf(filtered, "hangup-all-summaries.pdf");
    } catch {
      setExportError("Could not generate PDF on this device. Try Download TXT or JSON.");
    } finally {
      setIsExportingPdf(false);
    }
  }

  async function handleDownloadItemPdf(entry) {
    if (!entry || isExportingPdf) return;
    setIsExportingPdf(true);
    setExportError("");
    try {
      const { downloadEntriesPdf } = await import("@/lib/export");
      await downloadEntriesPdf([entry], `hangup-${entry.type || "check"}-${entry.id}.pdf`);
    } catch {
      setExportError("Could not generate PDF on this device. Try Download TXT instead.");
    } finally {
      setIsExportingPdf(false);
    }
  }

  async function handleDownloadItemTxt(entry) {
    setExportError("");
    try {
      const { downloadEntryTxt } = await import("@/lib/export");
      await downloadEntryTxt(entry);
    } catch {
      setExportError("Could not save TXT file in this browser.");
    }
  }

  async function handleDownloadAllJson() {
    setExportError("");
    try {
      const { downloadAllEntriesJson } = await import("@/lib/export");
      await downloadAllEntriesJson(filtered);
    } catch {
      setExportError("Could not save JSON file in this browser.");
    }
  }

  if (selectedEntry) {
    const r = selectedEntry.result || {};
    const summary = r.summary || {};
    const theme = getVerdictTheme(r);
    const TypeIcon = TYPE_ICONS[selectedEntry.type] || MessageSquare;
    const VerdictIcon =
      theme.level === "RED"
        ? AlertOctagon
        : theme.level === "AMBER"
          ? AlertTriangle
          : ShieldCheck;

    return (
      <SectionErrorBoundary name="history-detail" title="Could not open this summary">
        <div className="mx-auto max-w-4xl space-y-5 pb-28 md:pb-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141416] hover:bg-[#1E1E22] border border-white/[0.08] px-4 py-2 min-h-[48px] text-sm font-medium text-white cursor-pointer"
            >
              <ArrowLeft size={16} />
              <span>Back to history</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadItemPdf(selectedEntry)}
                disabled={isExportingPdf}
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-black font-semibold px-4 py-2 min-h-[48px] text-xs sm:text-sm cursor-pointer disabled:opacity-50"
              >
                <Download size={15} />
                <span>{isExportingPdf ? "Generating PDF..." : "Download PDF"}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadItemTxt(selectedEntry)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-white font-medium px-4 py-2 min-h-[48px] text-xs sm:text-sm cursor-pointer"
              >
                <FileText size={15} />
                <span>Download TXT</span>
              </button>
              {onDeleteEntry && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteEntry(selectedEntry);
                    setSelectedId(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5A2C]/15 hover:bg-[#FF5A2C]/25 border border-[#FF5A2C]/40 text-[#FF8C6B] font-medium px-4 py-2 min-h-[48px] text-xs sm:text-sm cursor-pointer"
                >
                  <Trash2 size={15} />
                  <span>Delete item</span>
                </button>
              )}
            </div>
          </div>

          {exportError && (
            <div
              role="alert"
              className="rounded-2xl bg-[#FF5A2C]/12 border border-[#FF5A2C]/40 px-4 py-3 text-sm text-white flex items-center gap-2"
            >
              <AlertCircle size={16} className="text-[#FF5A2C] shrink-0" />
              <span>{exportError}</span>
            </div>
          )}

          <GlassCard tintHex={theme.accentHex} className="p-6 space-y-5" interactive={false}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1 text-xs font-medium text-white">
                  <TypeIcon size={13} />
                  {TYPE_LABELS[selectedEntry.type] || "Message"}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${theme.badgeBg}`}
                >
                  <VerdictIcon size={13} />
                  {theme.chipLabel} · {r.risk_score}/100
                </span>
                <span className="text-xs text-[#9499A3]">
                  {selectedEntry.timestamp} · {selectedEntry.language || "en-IN"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectEntry(selectedEntry)}
                  className="rounded-full bg-white text-black font-semibold px-4 py-2 text-xs min-h-[48px] cursor-pointer"
                >
                  Open Victim View
                </button>
                {onOpenEvidenceEntry && (
                  <button
                    type="button"
                    onClick={() => onOpenEvidenceEntry(selectedEntry)}
                    className="rounded-full bg-white/10 hover:bg-white/20 text-white font-medium px-4 py-2 text-xs min-h-[48px] cursor-pointer"
                  >
                    Open Evidence
                  </button>
                )}
              </div>
            </div>

            <h2 className="text-xl sm:text-2xl font-semibold text-white">
              {selectedEntry.title || r.scam_type}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-black/40 border border-white/[0.08] p-4 space-y-1">
                <div className="text-xs uppercase tracking-wider text-[#9499A3]">
                  What happened
                </div>
                <p className="text-sm sm:text-base text-white">
                  {summary.what_happened || r.why_simple}
                </p>
              </div>
              <div className="rounded-2xl bg-black/40 border border-white/[0.08] p-4 space-y-1">
                <div className="text-xs uppercase tracking-wider text-[#9499A3]">Tactics</div>
                <p className="text-sm sm:text-base text-white">
                  {summary.tactics_summary ||
                    (r.tactics || []).map((tItem) => tItem.name).join(", ") ||
                    "None matched"}
                </p>
              </div>
              <div className="rounded-2xl bg-black/40 border border-white/[0.08] p-4 space-y-1">
                <div className="text-xs uppercase tracking-wider text-[#9499A3]">Verdict</div>
                <p className="text-sm sm:text-base text-white">
                  {summary.verdict_summary || `${r.verdict} (${r.risk_score}/100)`}
                </p>
              </div>
              <div className="rounded-2xl bg-black/40 border border-white/[0.08] p-4 space-y-1">
                <div className="text-xs uppercase tracking-wider text-[#9499A3]">
                  What to do
                </div>
                <p className="text-sm sm:text-base text-white">
                  {summary.what_to_do || r.main_instruction}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs uppercase tracking-wider text-[#9499A3]">
                {selectedEntry.type === "call"
                  ? "Full call transcript"
                  : selectedEntry.type === "screenshot"
                    ? "Text extracted from screenshot"
                    : "Message checked"}
              </div>
              <div
                tabIndex={0}
                role="region"
                aria-label="Saved message or call transcript"
                className="rounded-2xl bg-[#070708] border border-white/[0.08] p-4 text-sm sm:text-base text-[#E4E4E7] whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto thin-scroll"
              >
                {selectedEntry.text}
              </div>
            </div>
          </GlassCard>
        </div>
      </SectionErrorBoundary>
    );
  }

  return (
    <SectionErrorBoundary name="history-list" title="Could not load History">
      <div className="mx-auto max-w-5xl space-y-6 pb-28 md:pb-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-white">
              {t(language, "historyTitle")}
            </h1>
            <p className="text-sm text-[#9499A3]">
              {user
                ? `${t(language, "historySubtitleCloud")} (${user.email || "Signed in"})`
                : t(language, "historySubtitleGuest")}
            </p>
          </div>

          {history.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadAllPdf}
                disabled={isExportingPdf || filtered.length === 0}
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-black font-semibold px-4 py-2 min-h-[48px] text-xs cursor-pointer disabled:opacity-50"
              >
                <Download size={14} />
                <span>
                  {isExportingPdf ? "Preparing PDF..." : "Download all summaries (PDF)"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadAllJson}
                disabled={filtered.length === 0}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.1] px-4 py-2 min-h-[48px] text-xs font-medium text-white cursor-pointer disabled:opacity-50"
              >
                <FileJson size={14} />
                <span>JSON</span>
              </button>

              {!confirmDeleteAll ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAll(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5A2C]/10 hover:bg-[#FF5A2C]/20 border border-[#FF5A2C]/35 px-4 py-2 min-h-[48px] text-xs font-medium text-[#FF8C6B] cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>{t(language, "clearSession")}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmDeleteAll(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5A2C] text-black px-4 py-2 min-h-[48px] text-xs font-semibold cursor-pointer"
                >
                  <span>Confirm delete all</span>
                </button>
              )}
            </div>
          )}
        </div>

        {exportError && (
          <div
            role="alert"
            className="rounded-2xl bg-[#FF5A2C]/12 border border-[#FF5A2C]/40 px-4 py-3 text-sm text-white flex items-center gap-2"
          >
            <AlertCircle size={16} className="text-[#FF5A2C] shrink-0" />
            <span>{exportError}</span>
          </div>
        )}

        {history.length > 0 && (
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9499A3]"
              />
              <label htmlFor="history-search-input" className="sr-only">
                Search saved history
              </label>
              <input
                id="history-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, transcript, or tactics..."
                className="w-full rounded-full bg-[#0E0E0F] border border-white/[0.08] pl-10 pr-4 py-2.5 min-h-[48px] text-base text-white placeholder:text-[#8E939D] focus:outline-none focus:border-white/30"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {["all", "call", "message", "screenshot"].map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setTypeFilter(tp)}
                  className={`rounded-full px-3.5 py-2 text-xs font-medium min-h-[48px] cursor-pointer ${
                    typeFilter === tp
                      ? "bg-white text-black"
                      : "bg-[#0E0E0F] border border-white/[0.08] text-[#B4B8C2] hover:text-white"
                  }`}
                >
                  {tp === "all" ? "All types" : TYPE_LABELS[tp]}
                </button>
              ))}

              {["all", "RED", "AMBER", "GREEN"].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`rounded-full px-3.5 py-2 text-xs font-medium min-h-[48px] cursor-pointer ${
                    severityFilter === sev
                      ? "bg-white text-black"
                      : "bg-[#0E0E0F] border border-white/[0.08] text-[#B4B8C2] hover:text-white"
                  }`}
                >
                  {sev === "all"
                    ? "All risk"
                    : sev === "RED"
                      ? "Red"
                      : sev === "AMBER"
                        ? "Amber"
                        : "Green"}
                </button>
              ))}
            </div>
          </div>
        )}

        {history.length === 0 ? (
          <GlassCard className="p-8 text-center space-y-4" interactive={false}>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.07] text-white">
              <Clock size={22} />
            </div>
            <h2 className="text-xl font-medium text-white">{t(language, "noHistoryTitle")}</h2>
            <p className="text-sm sm:text-base text-[#9499A3] max-w-md mx-auto">
              {t(language, "noHistoryDesc")}
            </p>
            <button
              type="button"
              onClick={onGoToCheck}
              className="inline-flex items-center justify-center rounded-full bg-white text-black font-semibold px-6 py-3 min-h-[48px] cursor-pointer"
            >
              {t(language, "checkMessageBtn")}
            </button>
          </GlassCard>
        ) : filtered.length === 0 ? (
          <GlassCard className="p-6 text-center text-sm text-[#9499A3]" interactive={false}>
            No matching checks for your current search or filter.
          </GlassCard>
        ) : (
          <div className="space-y-3">
            {filtered.map((entry) => {
              const theme = getVerdictTheme(entry.result);
              const TypeIcon = TYPE_ICONS[entry.type] || MessageSquare;
              const Icon =
                theme.level === "RED"
                  ? AlertOctagon
                  : theme.level === "AMBER"
                    ? AlertTriangle
                    : ShieldCheck;

              return (
                <div
                  key={entry.id}
                  className="history-card-flip rounded-[24px] bg-gradient-to-b from-[#0E0E0F] to-[#161617] hover:border-white/20 border border-white/[0.06] p-5 transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedId(entry.id)}
                      className="flex-1 text-left space-y-2 min-w-0 cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.07] px-2.5 py-0.5 text-[11px] font-medium text-[#E4E4E7]">
                          <TypeIcon size={12} />
                          {TYPE_LABELS[entry.type] || "Message"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${theme.badgeBg}`}
                        >
                          <Icon size={13} />
                          {theme.chipLabel} · {entry.result?.risk_score ?? 0}/100
                        </span>
                        <span className="text-xs text-[#9499A3]">{entry.timestamp}</span>
                      </div>

                      <div className="text-base sm:text-lg font-medium text-white truncate">
                        {entry.title || entry.result?.scam_type}
                      </div>

                      <p className="text-sm text-[#9499A3] line-clamp-1">{entry.text}</p>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDownloadItemPdf(entry)}
                        title="Download PDF summary"
                        className="rounded-full bg-white/[0.07] hover:bg-white/[0.15] px-4 py-2 text-xs text-white min-h-[48px] min-w-[48px] cursor-pointer"
                      >
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedId(entry.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-white text-black font-semibold px-4 py-2 text-xs min-h-[48px] cursor-pointer"
                      >
                        <span>{t(language, "reopen")}</span>
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SectionErrorBoundary>
  );
}
