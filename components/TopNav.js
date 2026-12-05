/**
 * Global navigation bar (desktop centered pills + mobile 48px+ bottom tab bar + language switcher).
 */
"use client";

import {
  CheckCircle2,
  Clock,
  Download,
  FileSearch,
  Globe,
  LogIn,
  LogOut,
  PhoneCall,
  Radio,
  RotateCcw,
  Settings,
  ShieldAlert,
} from "lucide-react";
import { FEATURES, SUPPORTED_LANGUAGES } from "@/lib/config";
import { t } from "@/lib/i18n";
import ShieldLogo from "./ShieldLogo";

const NAV_ITEMS = [
  { id: "check", key: "navCheck", icon: ShieldAlert },
  ...(FEATURES.CALL_DEMO ? [{ id: "call", key: "navCallDemo", icon: Radio }] : []),
  { id: "evidence", key: "navEvidence", icon: FileSearch },
  { id: "respond", key: "navRespond", icon: CheckCircle2 },
  { id: "history", key: "navHistory", icon: Clock },
];

export default function TopNav({
  activeTab,
  onSelectTab,
  historyCount = 0,
  canInstall = false,
  onInstallClick,
  onNewCheck,
  onOpenSettings,
  user = null,
  onOpenAuth,
  onSignOut,
  language = "en-IN",
  onLanguageChange,
}) {
  const userInitials = user?.email ? user.email.slice(0, 2).toUpperCase() : null;

  return (
    <>
      <header className="sticky top-0 z-40 safe-top bg-[#050505]/85 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="mx-auto max-w-6xl px-1 min-[380px]:px-3 sm:px-6 h-16 flex items-center justify-between gap-0.5 min-[380px]:gap-2">
          {/* Left Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab("check")}
            aria-label="HangUp home"
            className="flex items-center gap-2 text-left rounded-full px-1.5 min-h-[48px] min-w-[48px] justify-center min-[380px]:justify-start hover:bg-white/[0.05] transition-colors cursor-pointer shrink-0"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black shrink-0">
              <ShieldLogo size={19} />
            </span>
            <span className="hidden min-[380px]:inline text-lg font-semibold tracking-tight text-white">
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
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm transition-all cursor-pointer ${
                    isActive
                      ? "bg-white text-black font-medium shadow-sm"
                      : "text-[#B4B8C2] hover:text-white hover:bg-white/[0.05]"
                  }`}
                >
                  <Icon size={15} />
                  <span>{t(language, item.key)}</span>
                  {item.id === "history" && historyCount > 0 && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[11px] leading-none font-medium ${
                        isActive ? "bg-black/15 text-black" : "bg-white/10 text-white"
                      }`}
                    >
                      {historyCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Icon Actions (all >= 48px touch targets on mobile, zero overflow at 320px) */}
          <div className="flex items-center gap-0.5 min-[380px]:gap-1.5 sm:gap-2">
            {FEATURES.MULTILINGUAL && onLanguageChange && (
              <div className="relative flex items-center shrink-0">
                <Globe
                  size={14}
                  className="pointer-events-none absolute left-2 text-[#B4B8C2] hidden min-[380px]:block"
                  aria-hidden="true"
                />
                <label htmlFor="top-language-select" className="sr-only">
                  Language
                </label>
                <select
                  id="top-language-select"
                  value={language}
                  onChange={(e) => onLanguageChange(e.target.value)}
                  className="rounded-full bg-[#0E0E0F] hover:bg-[#18181B] border border-white/[0.1] px-1.5 min-[380px]:pl-7 min-[380px]:pr-3 h-12 min-w-[48px] max-w-[58px] min-[380px]:max-w-none text-xs font-medium text-white focus:outline-none focus:border-white/30 cursor-pointer"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code} className="bg-[#121214]">
                      {lang.nativeLabel}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {canInstall && (
              <button
                type="button"
                onClick={onInstallClick}
                aria-label={t(language, "installApp")}
                className="hidden min-[400px]:flex min-w-[48px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-white/[0.09] hover:bg-white/[0.15] border border-white/[0.1] px-3 h-12 text-xs font-medium text-white transition-colors cursor-pointer shrink-0"
              >
                <Download size={15} className="shrink-0" />
                <span className="hidden sm:inline">{t(language, "installApp")}</span>
              </button>
            )}

            <a
              href="tel:1930"
              title="National Cyber Crime Helpline 1930"
              aria-label="Call 1930 Cyber Crime Helpline"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0E0E0F] border border-white/[0.08] text-[#E4E4E7] hover:text-white hover:border-white/20 transition-colors shrink-0"
            >
              <PhoneCall size={16} />
            </a>

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                title={t(language, "settings")}
                aria-label={t(language, "settings")}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0E0E0F] border border-white/[0.08] text-[#E4E4E7] hover:text-white hover:border-white/20 transition-colors cursor-pointer shrink-0"
              >
                <Settings size={16} />
              </button>
            )}

            {FEATURES.SUPABASE_HISTORY &&
              onOpenAuth &&
              (user ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  title={`Signed in as ${user.email || "user"} — Sign out`}
                  aria-label="Sign out"
                  className="flex items-center justify-center gap-1.5 rounded-full bg-[#0E0E0F] border border-white/[0.12] px-2.5 min-w-[48px] h-12 text-xs font-semibold text-white hover:border-white/30 cursor-pointer shrink-0"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-black text-[10px]">
                    {userInitials || "HU"}
                  </span>
                  <LogOut size={13} className="hidden sm:inline" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  aria-label={t(language, "signIn")}
                  title={t(language, "signIn")}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#0E0E0F] hover:bg-[#18181B] border border-white/[0.1] px-2.5 sm:px-3 min-w-[48px] h-12 text-xs font-medium text-white cursor-pointer shrink-0"
                >
                  <LogIn size={15} />
                  <span className="hidden sm:inline">{t(language, "signIn")}</span>
                </button>
              ))}

            <button
              type="button"
              onClick={onNewCheck}
              title="Start a new check"
              aria-label="Start a new check"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0E0E0F] border border-white/[0.08] text-[#E4E4E7] hover:text-white hover:border-white/20 transition-colors cursor-pointer shrink-0"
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
        <div className="grid grid-cols-5 gap-1 px-1 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`tap-press relative flex flex-col items-center justify-center gap-0.5 rounded-2xl min-h-[50px] px-0.5 py-1 text-[10px] font-medium transition-colors cursor-pointer ${
                  isActive ? "bg-white text-black" : "text-[#B4B8C2] hover:text-white"
                }`}
              >
                <Icon size={17} />
                <span className="truncate max-w-full">{t(language, item.key)}</span>
                {item.id === "history" && historyCount > 0 && (
                  <span
                    className={`absolute top-1.5 right-2 rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold ${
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
