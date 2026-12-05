/**
 * Android Web Share Target v2 landing view accepting shared text, URLs, or screenshot bridges.
 */
import { Suspense } from "react";
import HangUpApp from "@/components/HangUpApp";
import { MAX_INPUT_CHARS } from "@/lib/config";

function buildSharedPayload(searchParams) {
  const parts = [searchParams?.title, searchParams?.text, searchParams?.url]
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter(Boolean);

  // Deduplicate identical strings (some Android apps pass same text in title & text)
  const unique = [];
  for (const part of parts) {
    if (!unique.includes(part)) {
      unique.push(part);
    }
  }

  return unique.join("\n").slice(0, MAX_INPUT_CHARS);
}

export default async function SharePage({ searchParams }) {
  const resolvedParams = await searchParams;
  const combined = buildSharedPayload(resolvedParams);
  const sharedImageFlag = resolvedParams?.sharedImage === "1";
  const imageTooLargeFlag = resolvedParams?.imageTooLarge === "1";
  const hasContent = Boolean(combined.trim());

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-12 text-center text-base text-[#B4B8C2]">
          Loading shared message...
        </div>
      }
    >
      <HangUpApp
        initialSharedText={combined}
        initialSharedImageFlag={sharedImageFlag}
        initialEmptyShareNotice={!hasContent && !sharedImageFlag && !imageTooLargeFlag}
        initialShareError={
          imageTooLargeFlag
            ? "Shared screenshot was too large. Please pick a smaller image or paste the text."
            : ""
        }
        autoRunOnMount={hasContent}
      />
    </Suspense>
  );
}
