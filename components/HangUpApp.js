/**
 * Top-level client orchestrator managing tabs, offline/health banners, Supabase sync, guest fallback, Service Worker registration, and error boundaries.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import { fetchJsonWithResilience } from "@/lib/clientFetch";
import { APP_VERSION, FEATURES, MAX_INPUT_CHARS } from "@/lib/config";
import { compressScreenshot } from "@/lib/image";
import {
  getGuestHistory,
  getStoredLanguage,
  saveGuestHistory,
  saveStoredLanguage,
} from "@/lib/storage";
import {
  deleteAllUserAnalyses,
  deleteUserAnalysis,
  fetchUserAnalyses,
  getSupabaseClient,
  insertUserAnalysis,
  updateUserAnalysis,
} from "@/lib/supabase";
import AuthModal from "./AuthModal";
import CallDemoTab from "./CallDemoTab";
import CheckTab from "./CheckTab";
import EvidenceTab from "./EvidenceTab";
import GuardianShield3D from "./GuardianShield3D";
import HistoryTab from "./HistoryTab";
import RespondTab from "./RespondTab";
import SectionErrorBoundary from "./SectionErrorBoundary";
import SettingsModal from "./SettingsModal";
import TopNav from "./TopNav";
import VictimView from "./VictimView";

export default function HangUpApp({
  initialSharedText = "",
  initialSharedImageFlag = false,
  initialEmptyShareNotice = false,
  initialShareError = "",
  autoRunOnMount = false,
}) {
  const [activeTab, setActiveTab] = useState("check");
  const [checkViewMode, setCheckViewMode] = useState("input");
  const [language, setLanguage] = useState("en-IN");
  const [text, setText] = useState(initialSharedText.slice(0, MAX_INPUT_CHARS));
  const [analyzedText, setAnalyzedText] = useState("");
  const [result, setResult] = useState(null);
  const [activeCaseId, setActiveCaseId] = useState(null);
  const [history, setHistory] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState(initialShareError);
  const [retryCountdown, setRetryCountdown] = useState(0);
  const [isOffline, setIsOffline] = useState(false);
  const [serviceStatus, setServiceStatus] = useState({ mode: "online", version: APP_VERSION });
  const [supabaseNotice, setSupabaseNotice] = useState("");
  const [shareNotice, setShareNotice] = useState(
    initialEmptyShareNotice
      ? "Nothing was passed from the Share sheet. Paste or type the message below to check it."
      : ""
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [user, setUser] = useState(null);

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [iosHint, setIosHint] = useState(false);
  const autoRunTriggered = useRef(false);

  // Sync <html lang="..."> cleanly to active language for screen readers and hyphenation
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
    }
  }, [language]);

  useEffect(() => {
    setLanguage(getStoredLanguage());
    setHistory(getGuestHistory());

    // Offline / online reactive banner
    if (typeof navigator !== "undefined") {
      setIsOffline(navigator.onLine === false);
    }
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Register static-only Service Worker with kill switch check
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          reg.active?.postMessage({ type: "CHECK_KILL_SWITCH" });
        })
        .catch(() => {});
    }

    // Fetch lightweight unthrottled health chip
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((h) => {
        if (h?.mode) {
          setServiceStatus({
            mode: h.mode,
            version: h.version || APP_VERSION,
          });
        }
      })
      .catch(() => {});

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Countdown tick for rate-limit Retry-After guidance
  useEffect(() => {
    if (retryCountdown <= 0) return undefined;
    const timer = setTimeout(() => setRetryCountdown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [retryCountdown]);

  useEffect(() => {
    if (!FEATURES.SUPABASE_HISTORY) return undefined;
    const supabase = getSupabaseClient();
    if (!supabase) return undefined;

    let active = true;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!active) return;
        const currentUser = data?.user || null;
        setUser(currentUser);
        if (currentUser) {
          fetchUserAnalyses(currentUser.id)
            .then((rows) => {
              if (active) {
                setHistory(rows);
                setSupabaseNotice("");
              }
            })
            .catch(() => {
              if (active) {
                setSupabaseNotice(
                  "Cloud history unavailable right now — showing local device history."
                );
              }
            });
        }
      })
      .catch(() => {});

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user || null;
      setUser(nextUser);
      if (nextUser) {
        fetchUserAnalyses(nextUser.id)
          .then((rows) => {
            setHistory(rows);
            setSupabaseNotice("");
          })
          .catch(() => {
            setSupabaseNotice("Cloud sync timed out — continuing in local Guest history.");
          });
      } else {
        setHistory(getGuestHistory());
      }
    });

    return () => {
      active = false;
      sub?.subscription?.unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      saveGuestHistory(history);
    }
  }, [history, user]);

  useEffect(() => {
    function handleBeforeInstallPrompt(event) {
      event.preventDefault();
      setDeferredPrompt(event);
    }
    function handleAppInstalled() {
      setDeferredPrompt(null);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    try {
      const ua = navigator.userAgent || "";
      const isIOS = /iPad|iPhone|iPod/.test(ua);
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true;
      if (isIOS && !isStandalone) {
        setIosHint(true);
      }
    } catch {
      // Ignore userAgent checks
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // Desktop-only subtle parallax for background light beams
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return undefined;
    }

    let rafId = null;
    function onPointerMove(e) {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        const px = (e.clientX / window.innerWidth - 0.5) * 26;
        const py = (e.clientY / window.innerHeight - 0.5) * 26;
        document.documentElement.style.setProperty("--px", `${px.toFixed(1)}px`);
        document.documentElement.style.setProperty("--py", `${py.toFixed(1)}px`);
        rafId = null;
      });
    }

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const recordHistoryEntry = useCallback(
    async (entryText, entryResult, entryType = "message") => {
      const now = new Date();
      const localEntry = {
        id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
        type: entryType,
        title: entryResult?.scam_type || "Scam check",
        language: entryResult?.language || language,
        text: entryText,
        result: entryResult,
        createdAt: now.toISOString(),
        timestamp: now.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setActiveCaseId(localEntry.id);
      setHistory((prev) => [localEntry, ...prev.slice(0, 39)]);

      if (user) {
        try {
          const savedRow = await insertUserAnalysis(user.id, localEntry);
          if (savedRow) {
            setActiveCaseId(savedRow.id);
            setHistory((prev) =>
              prev.map((item) => (item.id === localEntry.id ? savedRow : item))
            );
            return savedRow;
          }
        } catch {
          setSupabaseNotice("Saved locally on this device (cloud sync paused).");
        }
      }
      return localEntry;
    },
    [language, user]
  );

  const runAnalysis = useCallback(
    async (inputValue, { appendMode = false, entryType = "message" } = {}) => {
      const trimmed = typeof inputValue === "string" ? inputValue.trim() : "";
      if (!trimmed) {
        setError("Please paste or type what the caller or sender said before checking.");
        return;
      }

      setError("");
      setShareNotice("");
      if (appendMode) setIsUpdating(true);
      else setIsAnalyzing(true);

      try {
        const res = await fetchJsonWithResilience(
          "/api/analyze",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: trimmed.slice(0, MAX_INPUT_CHARS),
              language,
            }),
          },
          { timeoutMs: 14000 }
        );

        if (!res.ok || !res.data) {
          if (res.status === 429 && res.retryAfterSeconds) {
            setRetryCountdown(res.retryAfterSeconds);
          }
          setError(res.error || "Could not complete check. Please tap Retry.");
          return;
        }

        const data = res.data;
        if (data.analysis_mode && data.analysis_mode !== "AI + rules") {
          setServiceStatus((prev) => ({ ...prev, mode: "basic" }));
        }

        setRetryCountdown(0);
        setAnalyzedText(trimmed);
        setText(trimmed);
        setResult(data);
        setCheckViewMode("victim");
        if (!appendMode) {
          setActiveTab("check");
        }

        if (appendMode && activeCaseId) {
          const updatedTitle = data.scam_type || "Scam check";
          let updatedTarget = null;
          setHistory((prev) =>
            prev.map((item) => {
              if (item.id !== activeCaseId) return item;
              updatedTarget = {
                ...item,
                text: trimmed,
                title: updatedTitle,
                result: data,
              };
              return updatedTarget;
            })
          );
          if (user && updatedTarget?.remoteId) {
            updateUserAnalysis(user.id, updatedTarget.remoteId, updatedTarget).catch(() => {});
          }
        } else {
          recordHistoryEntry(trimmed, data, entryType);
        }
      } catch {
        setError("Network error while checking. Your message is kept—please tap Retry.");
      } finally {
        setIsAnalyzing(false);
        setIsUpdating(false);
      }
    },
    [language, activeCaseId, recordHistoryEntry, user]
  );

  const runImageAnalysis = useCallback(
    async ({ base64, mimeType }) => {
      setError("");
      setShareNotice("");
      setIsAnalyzing(true);

      try {
        const res = await fetchJsonWithResilience(
          "/api/analyze-image",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              imageBase64: base64,
              mimeType,
              language,
            }),
          },
          { timeoutMs: 18000 }
        );

        if (!res.ok || !res.data) {
          if (res.status === 429 && res.retryAfterSeconds) {
            setRetryCountdown(res.retryAfterSeconds);
          }
          setError(
            res.error || "Could not read screenshot text. Please paste the message instead."
          );
          return;
        }

        const data = res.data;
        const extracted = data.extracted_text || "";
        setText(extracted);
        setAnalyzedText(extracted);
        setResult(data);
        setCheckViewMode("victim");
        setActiveTab("check");
        recordHistoryEntry(extracted, data, "screenshot");
      } catch {
        setError("Network error reading screenshot. Please try pasting the text.");
      } finally {
        setIsAnalyzing(false);
      }
    },
    [language, recordHistoryEntry]
  );

  const handleAppendContext = useCallback(
    async (nextLine) => {
      const base = (analyzedText || text || "").trim();
      const combined = base ? `${base}\n${nextLine}` : nextLine;
      const capped = combined.slice(-MAX_INPUT_CHARS);
      await runAnalysis(capped, { appendMode: true });
    },
    [analyzedText, text, runAnalysis]
  );

  useEffect(() => {
    if (autoRunTriggered.current) return;

    if (initialSharedImageFlag) {
      autoRunTriggered.current = true;
      (async () => {
        try {
          const dataUrl = window.sessionStorage.getItem("hangup_shared_image");
          window.sessionStorage.removeItem("hangup_shared_image");
          if (!dataUrl) {
            setError("Shared image could not be loaded. Please upload it below.");
            return;
          }
          const res = await fetch(dataUrl);
          const blob = await res.blob();
          const compressed = await compressScreenshot(blob);
          await runImageAnalysis(compressed);
        } catch (err) {
          setError(err?.message || "Could not process shared screenshot.");
        }
      })();
      return;
    }

    if (autoRunOnMount && initialSharedText.trim()) {
      autoRunTriggered.current = true;
      runAnalysis(initialSharedText);
    }
  }, [
    autoRunOnMount,
    initialSharedText,
    initialSharedImageFlag,
    runAnalysis,
    runImageAnalysis,
  ]);

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    try {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } catch {
      // Prompt dismissed
    } finally {
      setDeferredPrompt(null);
    }
  }

  function handleNewCheck() {
    setActiveTab("check");
    setCheckViewMode("input");
    setError("");
  }

  function handleSelectHistoryEntry(entry) {
    setActiveCaseId(entry.id);
    setText(entry.text);
    setAnalyzedText(entry.text);
    setResult(entry.result);
    setCheckViewMode("victim");
    setActiveTab("check");
    setError("");
  }

  const displayedError =
    retryCountdown > 0
      ? `Too many checks right now. Ready again in ${retryCountdown}s.`
      : error;

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        historyCount={history.length}
        canInstall={Boolean(deferredPrompt)}
        onInstallClick={handleInstallClick}
        onNewCheck={handleNewCheck}
        onOpenSettings={() => setSettingsOpen(true)}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onSignOut={async () => {
          const client = getSupabaseClient();
          await client?.auth.signOut().catch(() => {});
          setUser(null);
          setHistory(getGuestHistory());
        }}
        language={language}
        onLanguageChange={(nextLang) => {
          setLanguage(nextLang);
          saveStoredLanguage(nextLang);
        }}
      />

      <main className="flex-1 px-3 sm:px-6 pt-5 sm:pt-8">
        {isOffline && (
          <div
            role="status"
            className="mx-auto max-w-4xl mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F5A524]/15 border border-[#F5A524]/40 px-4 py-3 text-sm text-white"
          >
            <div className="flex items-center gap-2">
              <WifiOff size={16} className="text-[#F5A524] shrink-0" />
              <span>You&apos;re offline. Reconnect before tapping Retry.</span>
            </div>
            {text.trim() && (
              <button
                type="button"
                onClick={() => runAnalysis(text)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-black px-4 py-1.5 min-h-[40px] text-xs font-semibold cursor-pointer"
              >
                <RefreshCw size={13} />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {supabaseNotice && (
          <div
            role="status"
            className="mx-auto max-w-4xl mb-4 rounded-2xl bg-white/[0.06] border border-white/[0.1] px-4 py-2.5 text-xs sm:text-sm text-[#D4D6DC]"
          >
            {supabaseNotice}
          </div>
        )}

        {shareNotice && activeTab === "check" && checkViewMode === "input" && (
          <div className="mx-auto max-w-4xl mb-4 rounded-2xl bg-white/[0.06] border border-white/[0.1] px-4 py-3 text-sm text-[#E4E4E7]">
            {shareNotice}
          </div>
        )}

        {activeTab === "check" && checkViewMode === "victim" && result ? (
          <SectionErrorBoundary name="victim-view" title="Could not show verdict screen">
            <VictimView
              result={result}
              language={language}
              onOpenEvidence={() => setActiveTab("evidence")}
              onNewCheck={handleNewCheck}
              onAppendContext={handleAppendContext}
              isUpdating={isUpdating}
            />
          </SectionErrorBoundary>
        ) : activeTab === "check" ? (
          <CheckTab
            text={text}
            language={language}
            onTextChange={(val) => {
              setText(val);
              if (error) setError("");
            }}
            onAnalyze={(val) => runAnalysis(val)}
            onAnalyzeImage={runImageAnalysis}
            isAnalyzing={isAnalyzing}
            error={displayedError}
            onRetry={() => runAnalysis(text)}
            iosHint={iosHint}
            canInstall={Boolean(deferredPrompt)}
            onInstallClick={handleInstallClick}
          />
        ) : null}

        {activeTab === "call" && (
          <SectionErrorBoundary name="call-demo" title="Could not load Call Demo">
            <CallDemoTab
              language={language}
              shieldPreview={(risk, liveRes) => (
                <GuardianShield3D
                  riskScore={liveRes ? risk : null}
                  verdict={liveRes?.verdict}
                  pulseKey={
                    liveRes ? `${liveRes.verdict}:${liveRes.stage_reached?.length || 0}` : 0
                  }
                  size="md"
                />
              )}
              onSaveCallToHistory={(transcriptText, callResult) => {
                setText(transcriptText);
                setAnalyzedText(transcriptText);
                setResult(callResult);
                recordHistoryEntry(transcriptText, callResult, "call");
              }}
            />
          </SectionErrorBoundary>
        )}

        {activeTab === "evidence" && (
          <SectionErrorBoundary name="evidence" title="Could not load Evidence view">
            <EvidenceTab
              result={result}
              language={language}
              inputText={analyzedText || text}
              onBackToVictim={() => {
                setCheckViewMode("victim");
                setActiveTab("check");
              }}
              onGoToCheck={handleNewCheck}
              onAppendContext={handleAppendContext}
              isUpdating={isUpdating}
            />
          </SectionErrorBoundary>
        )}

        {activeTab === "respond" && (
          <SectionErrorBoundary name="respond" title="Could not load Respond plan">
            <RespondTab result={result} language={language} onGoToCheck={handleNewCheck} />
          </SectionErrorBoundary>
        )}

        {activeTab === "history" && (
          <HistoryTab
            history={history}
            language={language}
            user={user}
            onSelectEntry={handleSelectHistoryEntry}
            onOpenEvidenceEntry={(entry) => {
              setActiveCaseId(entry.id);
              setText(entry.text);
              setAnalyzedText(entry.text);
              setResult(entry.result);
              setActiveTab("evidence");
            }}
            onDeleteEntry={async (entry) => {
              setHistory((prev) => prev.filter((item) => item.id !== entry.id));
              if (user && entry.remoteId) {
                deleteUserAnalysis(user.id, entry.remoteId).catch(() => {});
              }
            }}
            onClearHistory={async () => {
              setHistory([]);
              saveGuestHistory([]);
              if (user) {
                deleteAllUserAnalyses(user.id).catch(() => {});
              }
            }}
            onGoToCheck={handleNewCheck}
          />
        )}
      </main>

      {/* Calm Status Footer */}
      <footer className="mx-auto w-full max-w-6xl px-4 sm:px-6 pb-24 md:pb-6 pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9499A3]">
        <div className="inline-flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              isOffline
                ? "bg-[#F5A524]"
                : serviceStatus.mode === "online"
                  ? "bg-[#22C55E]"
                  : "bg-[#9499A3]"
            }`}
            aria-hidden="true"
          />
          <span>
            {isOffline ? "Offline" : serviceStatus.mode === "online" ? "Online" : "Basic mode"}
          </span>
          <span>·</span>
          <span>v{serviceStatus.version}</span>
        </div>
        <span>Text-only analysis · Audio & screenshots never stored</span>
      </footer>

      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={(signedInUser) => setUser(signedInUser)}
      />
    </div>
  );
}
