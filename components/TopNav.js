"use client";

import {
  CheckCircle2,
  Clock,
  Download,
  FileSearch,
  PhoneCall,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import ShieldLogo from "./ShieldLogo";

const NAV_ITEMS = [
  { id: "check", label: "Check", icon: ShieldAlert },
  { id: "evidence", label: "Evidence", icon: FileSearch },
  { id: "respond", label: "Respond", icon: CheckCircle2 },
  { id: "history", label: "History", icon: Clock },
];

export default function TopNav({
  activeTab,
  onSelectTab,
  historyCount = 0,
  canInstall = false,
  onInstallClick,
  onNewCheck,
}) {
  return (
    <>
      {/* Top Bar */}
      <header className="sticky top-0 z-40 safe-top bg-[#050505]/85 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab("check")}
            className="flex items-center gap-2.5 text-left rounded-full px-2 py-1.5 -ml-2 hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black">
              <ShieldLogo size={19} />
            </span>
            <span className="text-lg font-semibold tracking-tight text-white">
              HangUp
            </span>
          </button>

          {/* Desktop Centered Pill Nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 rounded-full bg-[#0E0E0F] border border-white/[0.06] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm transition-all cursor-pointer ${
                    isActive
                      ? "bg-white text-black font-medium shadow-sm"
                      : "text-[#B4B8C2] hover:text-white hover:bg-white/[0.05]"
                  }`}
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                  {item.id === "history" && historyCount > 0 && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[11px] leading-none font-medium ${
                        isActive
                          ? "bg-black/15 text-black"
                          : "bg-white/10 text-white"
                      }`}
                    >
                      {historyCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Icon Actions */}
          <div className="flex items-center gap-2">
            {canInstall && (
              <button
                type="button"
                onClick={onInstallClick}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/[0.09] hover:bg-white/[0.15] border border-white/[0.1] px-3 sm:px-3.5 py-2 text-xs font-medium text-white transition-colors min-h-[40px] cursor-pointer"
              >
                <Download size={14} className="shrink-0" />
                <span>Install app</span>
              </button>
            )}

            <a
              href="tel:1930"
              title="National Cyber Crime Helpline 1930"
              aria-label="Call 1930 Cyber Crime Helpline"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0E0E0F] border border-white/[0.08] text-[#E4E4E7] hover:text-white hover:border-white/20 transition-colors"
            >
              <PhoneCall size={16} />
            </a>

            <button
              type="button"
              onClick={onNewCheck}
              title="Start a new check"
              aria-label="Start a new check"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0E0E0F] border border-white/[0.08] text-[#E4E4E7] hover:text-white hover:border-white/20 transition-colors cursor-pointer"
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar (< 768px, 48px+ touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 safe-bottom bg-[#0A0A0B]/95 backdrop-blur-xl border-t border-white/[0.08]"
      >
        <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`tap-press relative flex flex-col items-center justify-center gap-1 rounded-2xl min-h-[50px] px-1 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-white text-black"
                    : "text-[#B4B8C2] hover:text-white"
                }`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.id === "history" && historyCount > 0 && (
                  <span
                    className={`absolute top-1.5 right-3 rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold ${
                      isActive ? "bg-black text-white" : "bg-white/15 text-white"
                    }`}
                  >
                    {historyCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
