/**
 * Local-only device settings modal for Family Safe Word and saved family WhatsApp number.
 */
"use client";

import { useState } from "react";
import { Check, KeyRound, Phone, X } from "lucide-react";
import { FEATURES } from "@/lib/config";
import {
  getFamilyPhone,
  getFamilySafeWord,
  saveFamilyPhone,
  saveFamilySafeWord,
} from "@/lib/storage";
import { useBackClose } from "@/lib/useBackClose";

export default function SettingsModal({ isOpen, onClose, onSaved }) {
  const [safeWord, setSafeWord] = useState(() => getFamilySafeWord());
  const [familyPhone, setFamilyPhone] = useState(() => getFamilyPhone());
  const [saved, setSaved] = useState(false);

  useBackClose(isOpen, onClose, "settings");

  if (!isOpen) return null;

  function handleSave(e) {
    e.preventDefault();
    saveFamilySafeWord(safeWord);
    saveFamilyPhone(familyPhone);
    setSaved(true);
    onSaved?.({ safeWord: safeWord.trim(), familyPhone: familyPhone.replace(/[^\d]/g, "") });
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 650);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hangup-settings-title"
      className="modal-contain fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 backdrop-blur-md p-4 safe-top safe-bottom"
    >
      <div className="w-full max-w-md rounded-[28px] bg-gradient-to-b from-[#111113] to-[#17171A] border border-white/10 p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="hangup-settings-title" className="text-xl font-semibold text-white">
            Safety Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {FEATURES.FAMILY_SAFE_WORD && (
            <div className="space-y-2">
              <label
                htmlFor="settings-safe-word"
                className="flex items-center gap-2 text-sm font-medium text-white"
              >
                <KeyRound size={15} />
                <span>Family Safe Word</span>
              </label>
              <p className="text-xs text-[#B4B8C2] leading-relaxed">
                Agree on a private family code word ahead of time so if someone calls claiming
                an emergency, you can ask for it to confirm it is really them.
              </p>
              <input
                id="settings-safe-word"
                type="text"
                maxLength={60}
                value={safeWord}
                onChange={(e) => setSafeWord(e.target.value)}
                placeholder="e.g. MangoTree9"
                className="w-full rounded-xl bg-[#080809] border border-white/15 px-3.5 py-2.5 min-h-[48px] text-base text-white placeholder:text-[#8E939D] focus:outline-none focus:border-white/40"
              />
            </div>
          )}

          <div className="space-y-2">
            <label
              htmlFor="settings-family-phone"
              className="flex items-center gap-2 text-sm font-medium text-white"
            >
              <Phone size={15} />
              <span>Trusted Family WhatsApp Number</span>
            </label>
            <input
              id="settings-family-phone"
              type="tel"
              inputMode="numeric"
              value={familyPhone}
              onChange={(e) => setFamilyPhone(e.target.value)}
              placeholder="91XXXXXXXXXX (optional)"
              className="w-full rounded-xl bg-[#080809] border border-white/15 px-3.5 py-2.5 min-h-[48px] text-base text-white placeholder:text-[#8E939D] focus:outline-none focus:border-white/40"
            />
          </div>

          <p className="text-xs text-[#9499A3]">
            Stored only on this device (localStorage). Never sent to any server.
          </p>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 rounded-full bg-white text-black font-semibold py-3 min-h-[48px] text-base hover:bg-[#EAECEF] cursor-pointer"
          >
            {saved && <Check size={17} />}
            <span>{saved ? "Saved on device" : "Save settings"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
