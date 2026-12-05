/**
 * Heuristic suspicious-link review panel explicitly marked as a non-authoritative check.
 */
"use client";

import { AlertTriangle, Link2 } from "lucide-react";
import { t } from "@/lib/i18n";
import GlassCard from "./GlassCard";

export default function LinksCard({ links, language = "en-IN" }) {
  if (!Array.isArray(links) || links.length === 0) return null;

  return (
    <GlassCard className="p-5 sm:p-6 space-y-3" interactive={false}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-white font-medium">
          <Link2 size={18} />
          <h3 className="text-base sm:text-lg">{t(language, "linksTitle")}</h3>
        </div>
        <span className="rounded-full bg-white/[0.06] border border-white/[0.08] px-3 py-1 text-xs text-[#B4B8C2]">
          {t(language, "linksDisclaimer")}
        </span>
      </div>

      <div className="space-y-2.5">
        {links.map((item) => {
          const isHigh = item.risk === "High";
          const isMedium = item.risk === "Medium";
          const badgeClass = isHigh
            ? "bg-[#FF5A2C]/15 text-[#FF8C6B] border-[#FF5A2C]/40"
            : isMedium
              ? "bg-[#F5A524]/15 text-[#FBC15E] border-[#F5A524]/40"
              : "bg-white/10 text-[#D9DEE3] border-white/15";

          return (
            <div
              key={item.url}
              className="rounded-2xl bg-[#0A0A0B] border border-white/[0.07] p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <code className="text-sm text-white break-all">{item.url}</code>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
                >
                  <AlertTriangle size={12} />
                  {item.risk} risk
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {item.flags.map((flag) => (
                  <span
                    key={flag}
                    className="rounded-full bg-white/[0.05] px-2.5 py-1 text-xs text-[#D4D6DC]"
                  >
                    {flag}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}
