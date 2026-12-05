/**
 * Step-by-step Respond plan with copyable scripts, family alert message, 1930/cybercrime/Chakshu routing, and Do Not list.
 */
"use client";

import { useState } from "react";
import {
  Ban,
  Check,
  Copy,
  ExternalLink,
  MessageSquareQuote,
  PhoneCall,
  Share2,
  ShieldAlert,
} from "lucide-react";
import { t } from "@/lib/i18n";
import GlassCard from "./GlassCard";

function CopyButton({ text, label = "Copy" }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.1] px-4 py-2 min-h-[48px] text-xs font-medium text-white transition-colors shrink-0 cursor-pointer"
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}

export default function RespondTab({ result, language = "en-IN", onGoToCheck }) {
  if (!result) {
    return (
      <div className="mx-auto max-w-3xl pb-28 md:pb-10">
        <GlassCard className="p-8 text-center space-y-4" interactive={false}>
          <h2 className="text-2xl font-semibold text-white">
            Action steps appear after a check
          </h2>
          <p className="text-base text-[#B4B8C2]">
            Run a check on a call or message to get your customized script, family WhatsApp
            alert, and official Indian reporting links.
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

  const numberedSteps = [
    {
      title: "Stop and hang up or stop replying",
      detail: result.main_instruction,
    },
    {
      title: "Use this reply if you are still on the call",
      detail: result.say_this,
    },
    {
      title: "Tell a trusted family member right away",
      detail: result.family_alert,
    },
    {
      title: "Report the incident using the official Indian portals below",
      detail:
        "If money left your account or you shared OTP/PIN/bank details: call 1930, file on cybercrime.gov.in, and tell your bank immediately. If you did not lose money: report the number on Chakshu at sancharsaathi.gov.in.",
    },
  ];

  const doNotList = Array.isArray(result.do_not) ? result.do_not : [];
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(result.family_alert || "")}`;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-28 md:pb-10">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-white">
          {t(language, "respondTitle")}
        </h1>
        <p className="text-sm sm:text-base text-[#9499A3]">{t(language, "respondSubtitle")}</p>
      </div>

      {/* Numbered Action Steps with Copy Buttons */}
      <GlassCard className="p-5 sm:p-7 space-y-4" interactive={false}>
        <h2 className="text-lg font-medium text-white">Numbered action steps</h2>
        <div className="space-y-3">
          {numberedSteps.map((step, idx) => (
            <div
              key={step.title}
              className="rounded-2xl bg-[#0A0A0B] border border-white/[0.07] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-black text-sm font-bold">
                  {idx + 1}
                </span>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-white">{step.title}</h3>
                  <p className="text-sm sm:text-base text-[#D4D6DC] leading-relaxed">
                    {step.detail}
                  </p>
                </div>
              </div>
              <CopyButton text={`${step.title}: ${step.detail}`} />
            </div>
          ))}
        </div>
      </GlassCard>

      {/* What to say + Family alert text */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <GlassCard className="p-6 space-y-4" interactive={false}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-white font-medium">
              <MessageSquareQuote size={18} />
              <h2>What to say script</h2>
            </div>
            <CopyButton text={result.say_this} label="Copy script" />
          </div>
          <p className="rounded-2xl bg-[#09090A] border border-white/[0.07] p-4 text-base sm:text-lg text-white leading-relaxed">
            &ldquo;{result.say_this}&rdquo;
          </p>
        </GlassCard>

        <GlassCard className="p-6 space-y-4" interactive={false}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-white font-medium">
              <Share2 size={18} />
              <h2>Family alert text</h2>
            </div>
            <CopyButton text={result.family_alert} label="Copy alert" />
          </div>
          <p className="rounded-2xl bg-[#09090A] border border-white/[0.07] p-4 text-base text-[#E4E4E7] leading-relaxed">
            {result.family_alert}
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-[#22C55E] text-black font-semibold px-5 py-2.5 min-h-[44px] text-sm"
          >
            <span>Open in WhatsApp</span>
            <ExternalLink size={15} />
          </a>
        </GlassCard>
      </div>

      {/* Report Routing + Do Not List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <GlassCard className="p-6 space-y-4" interactive={false}>
          <div className="flex items-center gap-2 text-white font-medium">
            <ShieldAlert size={18} />
            <h2>Where to report in India</h2>
          </div>

          <div className="space-y-3 text-sm sm:text-base">
            <div className="rounded-2xl bg-[#FF5A2C]/10 border border-[#FF5A2C]/35 p-4 space-y-2.5">
              <div className="font-semibold text-white">
                Lost money or shared bank / OTP details?
              </div>
              <p className="text-[#E4E4E7] text-sm">
                Call 1930, file at cybercrime.gov.in, and call your bank card helpline
                immediately.
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href="tel:1930"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white text-black font-semibold px-4 py-2 text-xs min-h-[40px]"
                >
                  <PhoneCall size={14} />
                  Call 1930
                </a>
                <a
                  href="https://cybercrime.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 text-white font-medium px-4 py-2 text-xs min-h-[40px]"
                >
                  cybercrime.gov.in
                  <ExternalLink size={13} />
                </a>
              </div>
            </div>

            <div className="rounded-2xl bg-[#0A0A0B] border border-white/[0.08] p-4 space-y-2.5">
              <div className="font-semibold text-white">
                No money lost — want to block the scammer?
              </div>
              <p className="text-[#B4B8C2] text-sm">
                Report suspected fraud numbers, WhatsApp calls, or SMS links on Chakshu.
              </p>
              <a
                href="https://sancharsaathi.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.1] hover:bg-white/[0.18] text-white font-medium px-4 py-2 text-xs min-h-[40px]"
              >
                Chakshu (sancharsaathi.gov.in)
                <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-6 space-y-4" interactive={false}>
          <div className="flex items-center gap-2 text-white font-medium">
            <Ban size={18} className="text-[#FF5A2C]" />
            <h2>Do not do these</h2>
          </div>

          <ul className="space-y-2.5">
            {doNotList.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 rounded-2xl bg-[#0A0A0B] border border-white/[0.07] p-3.5 text-sm sm:text-base text-[#E4E4E7]"
              >
                <span className="mt-0.5 h-2 w-2 rounded-full bg-[#FF5A2C] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </GlassCard>
      </div>
    </div>
  );
}
