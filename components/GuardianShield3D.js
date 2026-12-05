/**
 * Progressive-enhancement 3D Guardian Shield wrapper with hardware capability checks and automatic static CSS fallback.
 */
"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useState } from "react";
import { ENABLE_3D } from "@/lib/config";
import { SEVERITY_COLORS } from "@/lib/severity";
import ShieldLogo from "./ShieldLogo";

const DISABLE_3D_SESSION_KEY = "hangup_3d_low_fps_disabled";

const LazyShieldCanvas = dynamic(() => import("./GuardianShieldCanvas"), {
  ssr: false,
  loading: () => null,
});

class ShieldErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function getShieldColor(riskScore, verdict) {
  if (riskScore === null || riskScore === undefined) return "#9CA3AF";
  if (verdict === "SCAM_LIKELY" || riskScore >= 85 || riskScore >= 70) {
    return SEVERITY_COLORS.Critical;
  }
  if (riskScore >= 50 || verdict === "SUSPICIOUS") {
    return SEVERITY_COLORS.Medium;
  }
  return SEVERITY_COLORS.Safe;
}

function StaticShieldRing({ colorHex, size = "md" }) {
  const dimClass = size === "sm" ? "h-14 w-14" : size === "lg" ? "h-36 w-36" : "h-24 w-24";
  const iconSize = size === "sm" ? 22 : size === "lg" ? 42 : 30;

  return (
    <div
      aria-hidden="true"
      className={`${dimClass} pointer-events-none relative mx-auto flex items-center justify-center rounded-full border`}
      style={{
        borderColor: `${colorHex}66`,
        background: `radial-gradient(circle, ${colorHex}26 0%, rgba(14,14,15,0.9) 72%)`,
        boxShadow: `0 0 28px ${colorHex}22`,
      }}
    >
      <ShieldLogo size={iconSize} className="text-white" />
    </div>
  );
}

export default function GuardianShield3D({
  riskScore = null,
  verdict = null,
  pulseKey = 0,
  size = "md",
}) {
  const [useWebGL, setUseWebGL] = useState(false);
  const colorHex = getShieldColor(riskScore, verdict);
  const riskRatio =
    riskScore === null || riskScore === undefined
      ? 0
      : Math.max(0, Math.min(1, Number(riskScore) / 100));

  const disable3DForSession = useCallback(() => {
    try {
      window.sessionStorage.setItem(DISABLE_3D_SESSION_KEY, "1");
    } catch {
      // Ignore storage errors
    }
    setUseWebGL(false);
  }, []);

  useEffect(() => {
    if (!ENABLE_3D || typeof window === "undefined") {
      setUseWebGL(false);
      return undefined;
    }

    function evaluateCapabilities() {
      try {
        try {
          if (window.sessionStorage.getItem(DISABLE_3D_SESSION_KEY) === "1") {
            setUseWebGL(false);
            return;
          }
        } catch {
          // Ignore storage block
        }

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const isSmallViewport = window.innerWidth < 768;
        const lowMemory =
          typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 2;
        const lowCpu =
          typeof navigator.hardwareConcurrency === "number" &&
          navigator.hardwareConcurrency <= 2;

        if (reduced || isSmallViewport || lowMemory || lowCpu) {
          setUseWebGL(false);
          return;
        }

        const testCanvas = document.createElement("canvas");
        const gl = testCanvas.getContext("webgl2") || testCanvas.getContext("webgl");
        setUseWebGL(Boolean(gl));
      } catch {
        setUseWebGL(false);
      }
    }

    evaluateCapabilities();
    window.addEventListener("resize", evaluateCapabilities);
    return () => window.removeEventListener("resize", evaluateCapabilities);
  }, []);

  const heightClass = size === "sm" ? "h-16 w-16" : size === "lg" ? "h-40 w-40" : "h-28 w-28";

  const staticFallback = <StaticShieldRing colorHex={colorHex} size={size} />;

  if (!useWebGL) {
    return staticFallback;
  }

  return (
    <ShieldErrorBoundary fallback={staticFallback}>
      <LazyShieldCanvas
        colorHex={colorHex}
        riskRatio={riskRatio}
        pulseTrigger={pulseKey}
        heightClass={heightClass}
        onPerformanceDegrade={disable3DForSession}
        onContextLost={disable3DForSession}
      />
    </ShieldErrorBoundary>
  );
}
