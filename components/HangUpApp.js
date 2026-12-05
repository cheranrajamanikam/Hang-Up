"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_INPUT_CHARS } from "@/lib/config";
import CheckTab from "./CheckTab";
import EvidenceTab from "./EvidenceTab";
import HistoryTab from "./HistoryTab";
import RespondTab from "./RespondTab";
import TopNav from "./TopNav";
import VictimView from "./VictimView";

export default function HangUpApp({
  initialSharedText = "",
  initialEmptyShareNotice = false,
  autoRunOnMount = false,
}) {
  const [activeTab, setActiveTab] = useState("check");
  const [checkViewMode, setCheckViewMode] = useState("input"); // "input" | "victim"
  const [text, setText] = useState(initialSharedText.slice(0, MAX_INPUT_CHARS));
  const [analyzedText, setAnalyzedText] = useState("");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [shareNotice, setShareNotice] = useState(
    initialEmptyShareNotice
      ? "Nothing was passed from the Share sheet. Paste or type the message below to check it."
      : ""
  );

  // PWA install state
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [iosHint, setIosHint] = useState(false);
  const autoRunTriggered = useRef(false);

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

    // Detect iOS Safari when not already installed as standalone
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
      // Ignore userAgent checks if blocked
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const runAnalysis = useCallback(async (inputValue) => {
    const trimmed = typeof inputValue === "string" ? inputValue.trim() : "";
    if (!trimmed) {
      setError("Please paste or type what the caller or sender said before checking.");
      return;
    }

    setError("");
    setShareNotice("");
    setIsAnalyzing(true);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed.slice(0, MAX_INPUT_CHARS) }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Could not complete check. Please tap Retry.");
        return;
      }

      const now = new Date();
      const timeLabel = now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      setAnalyzedText(trimmed);
      setResult(data);
      setCheckViewMode("victim");
      setActiveTab("check");

      setHistory((prev) => [
        {
          id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
          text: trimmed,
          result: data,
          timestamp: timeLabel,
        },
        ...prev.slice(0, 24),
      ]);
    } catch {
      setError("Network error while checking. Please check your connection and tap Retry.");
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  useEffect(() => {
    if (autoRunOnMount && initialSharedText.trim() && !autoRunTriggered.current) {
      autoRunTriggered.current = true;
      runAnalysis(initialSharedText);
    }
  }, [autoRunOnMount, initialSharedText, runAnalysis]);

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

  function handleSelectTab(tabId) {
    setActiveTab(tabId);
  }

  function handleNewCheck() {
    setActiveTab("check");
    setCheckViewMode("input");
    setError("");
  }

  function handleSelectHistoryEntry(entry) {
    setText(entry.text);
    setAnalyzedText(entry.text);
    setResult(entry.result);
    setCheckViewMode("victim");
    setActiveTab("check");
    setError("");
  }

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        historyCount={history.length}
        canInstall={Boolean(deferredPrompt)}
        onInstallClick={handleInstallClick}
        onNewCheck={handleNewCheck}
      />

      <main className="flex-1 px-4 sm:px-6 pt-5 sm:pt-8">
        {shareNotice && activeTab === "check" && checkViewMode === "input" && (
          <div className="mx-auto max-w-4xl mb-4 rounded-2xl bg-white/[0.06] border border-white/[0.1] px-4 py-3 text-sm text-[#E4E4E7]">
            {shareNotice}
          </div>
        )}

        {activeTab === "check" && checkViewMode === "victim" && result ? (
          <VictimView
            result={result}
            onOpenEvidence={() => setActiveTab("evidence")}
            onNewCheck={handleNewCheck}
          />
        ) : activeTab === "check" ? (
          <CheckTab
            text={text}
            onTextChange={(val) => {
              setText(val);
              if (error) setError("");
            }}
            onAnalyze={runAnalysis}
            isAnalyzing={isAnalyzing}
            error={error}
            onRetry={() => runAnalysis(text)}
            iosHint={iosHint}
          />
        ) : null}

        {activeTab === "evidence" && (
          <EvidenceTab
            result={result}
            inputText={analyzedText || text}
            onBackToVictim={() => {
              setCheckViewMode("victim");
              setActiveTab("check");
            }}
            onGoToCheck={handleNewCheck}
          />
        )}

        {activeTab === "respond" && (
          <RespondTab result={result} onGoToCheck={handleNewCheck} />
        )}

        {activeTab === "history" && (
          <HistoryTab
            history={history}
            onSelectEntry={handleSelectHistoryEntry}
            onClearHistory={() => setHistory([])}
            onGoToCheck={handleNewCheck}
          />
        )}
      </main>
    </div>
  );
}
