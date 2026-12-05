/**
 * Supabase email/password and Google OAuth modal with permanent Continue-as-guest option and Back-button support.
 */
"use client";

import { useState } from "react";
import { AlertCircle, Lock, Mail, UserCheck, X } from "lucide-react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { useBackClose } from "@/lib/useBackClose";
import ShieldLogo from "./ShieldLogo";

export default function AuthModal({ isOpen, onClose, onAuthSuccess, standalone = false }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useBackClose(isOpen && !standalone, onClose, "auth");

  if (!isOpen) return null;

  const configured = isSupabaseConfigured();

  async function handleEmailSubmit(e) {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client) {
      setError("Supabase login is not configured yet. Please continue as guest.");
      return;
    }

    setError("");
    setNotice("");
    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error: signUpErr } = await client.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpErr) throw signUpErr;
        if (data?.user && !data.session) {
          setNotice(
            "Account created! Check your email for a confirmation link, or continue as guest."
          );
        } else if (data?.user) {
          onAuthSuccess?.(data.user);
          onClose?.();
        }
      } else {
        const { data, error: signInErr } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        if (data?.user) {
          onAuthSuccess?.(data.user);
          onClose?.();
        }
      }
    } catch (err) {
      setError(err?.message || "Could not sign in. Check your email and password.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    const client = getSupabaseClient();
    if (!client) {
      setError("Supabase login is not configured yet. Please continue as guest.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const redirectOrigin = typeof window !== "undefined" ? window.location.origin : undefined;
      const { error: oauthErr } = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectOrigin,
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err) {
      const msg = String(err?.message || "").toLowerCase();
      // Handle user closing or cancelling Google sign-in cleanly without alarming banners
      if (
        !msg.includes("cancel") &&
        !msg.includes("closed") &&
        !msg.includes("access_denied")
      ) {
        setError(
          "Google sign-in could not be completed. You can sign in by email or continue as guest."
        );
      }
      setLoading(false);
    }
  }

  const cardBody = (
    <div className="w-full max-w-md rounded-[28px] bg-gradient-to-b from-[#0E0E0F] to-[#161617] border border-white/[0.08] p-6 sm:p-7 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_24px_48px_rgba(0,0,0,0.65)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black">
            <ShieldLogo size={18} />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">HangUp Account</h2>
            <p className="text-xs text-[#9499A3]">
              Sync text summaries privately across devices
            </p>
          </div>
        </div>

        {!standalone && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {!configured ? (
        <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 text-sm text-[#D4D6DC] space-y-2">
          <p className="font-medium text-white">Cloud login is optional</p>
          <p>
            Supabase keys are not configured on this server yet. You can continue as a guest
            right now—your history stays safely on this device.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-[#09090A] border border-white/[0.07] p-1">
            <button
              type="button"
              onClick={() => setMode("signin")}
              className={`rounded-full py-2 min-h-[44px] text-xs font-medium cursor-pointer ${
                mode === "signin" ? "bg-white text-black" : "text-[#B4B8C2]"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setMode("signup")}
              className={`rounded-full py-2 min-h-[44px] text-xs font-medium cursor-pointer ${
                mode === "signup" ? "bg-white text-black" : "text-[#B4B8C2]"
              }`}
            >
              Create account
            </button>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-full bg-white text-black hover:bg-[#EAECEF] font-semibold py-3 min-h-[48px] text-sm cursor-pointer disabled:opacity-50"
          >
            <span>Continue with Google</span>
          </button>

          <div className="flex items-center gap-3 text-xs text-[#9499A3]">
            <div className="h-px flex-1 bg-white/10" />
            <span>or use email</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3">
            <div className="relative">
              <Mail
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9499A3]"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                aria-label="Email address"
                className="w-full rounded-xl bg-[#070708] border border-white/15 pl-10 pr-4 py-3 min-h-[48px] text-base text-white placeholder:text-[#8E939D] focus:outline-none focus:border-white/40"
              />
            </div>

            <div className="relative">
              <Lock
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9499A3]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 characters)"
                aria-label="Password"
                className="w-full rounded-xl bg-[#070708] border border-white/15 pl-10 pr-4 py-3 min-h-[48px] text-base text-white placeholder:text-[#8E939D] focus:outline-none focus:border-white/40"
              />
            </div>

            {error && (
              <div className="rounded-xl bg-[#FF5A2C]/15 border border-[#FF5A2C]/40 p-3 text-xs text-white flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 text-[#FF5A2C] mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/40 p-3 text-xs text-white">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-white/[0.12] hover:bg-white/[0.2] border border-white/15 text-white font-semibold py-3 min-h-[48px] text-sm cursor-pointer disabled:opacity-50"
            >
              {loading
                ? "Please wait..."
                : mode === "signup"
                  ? "Create account"
                  : "Sign in with email"}
            </button>
          </form>
        </>
      )}

      <button
        type="button"
        onClick={onClose}
        className="w-full flex items-center justify-center gap-2 rounded-full bg-[#09090A] hover:bg-[#141417] border border-white/[0.08] py-3 min-h-[48px] text-sm font-medium text-[#D4D6DC] cursor-pointer"
      >
        <UserCheck size={16} />
        <span>Continue as guest</span>
      </button>

      <p className="text-[11px] text-center text-[#9499A3]">
        No audio recordings or screenshots are ever stored in your account—only text and
        summaries.
      </p>
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center px-4 py-10">
        {cardBody}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account sign in"
      className="modal-contain fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 backdrop-blur-md p-4 safe-top safe-bottom"
    >
      {cardBody}
    </div>
  );
}
