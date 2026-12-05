"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

/**
 * Route-level React error boundary so unexpected UI failures never render a blank white screen.
 */
export default function RouteError({ error, reset }) {
  useEffect(() => {
    console.warn(`[hangup][ui-error] code=${error?.name || "Error"}`);
  }, [error]);

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-[#050505] text-[#F5F5F7] px-4 py-10">
      <div className="max-w-md w-full rounded-[28px] bg-[#0E0E0F] border border-white/10 p-6 sm:p-8 text-center space-y-5 shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FF5A2C]/15 border border-[#FF5A2C]/40 text-[#FF5A2C]">
          <AlertTriangle size={26} />
        </div>
        <h1 className="text-2xl font-semibold text-white">HangUp paused briefly</h1>
        <p className="text-base text-[#B4B8C2] leading-relaxed">
          Something unexpected happened on this screen. If you feel pressured on a call right
          now, hang up and call <strong>1930</strong> or a trusted family member.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => reset?.()}
            className="inline-flex items-center gap-2 rounded-full bg-white text-black font-semibold px-6 py-3 min-h-[48px] text-base cursor-pointer"
          >
            <RotateCcw size={16} />
            <span>Try again</span>
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white font-medium px-6 py-3 min-h-[48px] text-base"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
