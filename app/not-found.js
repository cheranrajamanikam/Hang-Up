import Link from "next/link";

/**
 * Calm dark-glass 404 screen so broken links or old shared routes guide back to Check.
 */
export default function NotFoundPage() {
  return (
    <main className="min-h-[100dvh] flex items-center justify-center px-4 py-10">
      <div className="max-w-md w-full rounded-[28px] bg-[#0E0E0F] border border-white/10 p-6 sm:p-8 text-center space-y-5">
        <div className="text-sm uppercase tracking-wider text-[#9499A3]">404</div>
        <h1 className="text-2xl font-semibold text-white">Page not found</h1>
        <p className="text-base text-[#B4B8C2]">
          That HangUp screen does not exist. Return to Check to inspect a call or message.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-full bg-white text-black font-semibold px-6 py-3 min-h-[48px] text-base"
        >
          Open HangUp Check
        </Link>
      </div>
    </main>
  );
}
