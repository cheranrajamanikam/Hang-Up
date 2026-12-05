"use client";

/**
 * Root-level fallback error boundary required by Next.js App Router for catastrophic errors.
 */
export default function GlobalError({ reset }) {
  return (
    <html lang="en">
      <body className="min-h-[100dvh] bg-[#050505] text-[#F5F5F7] flex items-center justify-center px-4 py-10 font-sans">
        <div className="max-w-md w-full rounded-[28px] bg-[#0E0E0F] border border-white/10 p-6 sm:p-8 text-center space-y-5">
          <h1 className="text-2xl font-semibold text-white">HangUp hit a temporary issue</h1>
          <p className="text-base text-[#B4B8C2] leading-relaxed">
            If someone is pressuring you to pay or stay on video call, hang up right now and
            call 1930 or a family member.
          </p>
          <button
            type="button"
            onClick={() => reset?.()}
            className="inline-flex items-center justify-center rounded-full bg-white text-black font-semibold px-6 py-3 min-h-[48px] text-base cursor-pointer"
          >
            Reload HangUp
          </button>
        </div>
      </body>
    </html>
  );
}
