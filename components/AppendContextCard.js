/**
 * Incremental follow-up card ("Add what they said next") appended to the active scam check.
 */
"use client";

import { useState } from "react";
import { PlusCircle } from "lucide-react";
import { FEATURES } from "@/lib/config";
import { t } from "@/lib/i18n";
import GlassCard from "./GlassCard";

export default function AppendContextCard({ onAppend, isUpdating, language = "en-IN" }) {
  const [nextLine, setNextLine] = useState("");

  if (!FEATURES.APPEND_CONTEXT || !onAppend) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    const cleaned = nextLine.trim();
    if (!cleaned || isUpdating) return;
    await onAppend(cleaned);
    setNextLine("");
  }

  return (
    <GlassCard className="p-5 sm:p-6" interactive={false}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <label
          htmlFor="append-next-input"
          className="flex items-center gap-2 text-base font-medium text-white"
        >
          <PlusCircle size={18} />
          <span>{t(language, "addNextTitle")}</span>
        </label>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="append-next-input"
            type="text"
            maxLength={1000}
            value={nextLine}
            onChange={(e) => setNextLine(e.target.value)}
            placeholder={t(language, "addNextPlaceholder")}
            className="flex-1 rounded-2xl bg-[#080809] border border-white/[0.1] px-4 py-3 min-h-[48px] text-base text-white placeholder:text-[#8E939D] focus:outline-none focus:border-white/35"
          />
          <button
            type="submit"
            disabled={isUpdating || !nextLine.trim()}
            className="tap-press shrink-0 rounded-full bg-white text-black hover:bg-[#EAECEF] disabled:bg-white/25 disabled:text-black/60 font-semibold px-6 py-3 min-h-[48px] text-base cursor-pointer"
          >
            {isUpdating ? t(language, "updatingCheck") : t(language, "addNextBtn")}
          </button>
        </div>
      </form>
    </GlassCard>
  );
}
