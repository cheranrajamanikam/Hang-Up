"use client";

import { useRef } from "react";

/**
 * Monochrome layered glass card matching HangUp's design system:
 * - Vertical gradient #0E0E0F -> #161617, 1px hairline border, 28px+ radius
 * - Desktop-only subtle 3D tilt (max 6 deg) + cursor light sheen
 * - Optional faint bottom tint for severity cards
 * - Motion disabled automatically under prefers-reduced-motion
 */
export default function GlassCard({
  children,
  className = "",
  tintHex = null,
  interactive = true,
  as: Component = "div",
  ...props
}) {
  const cardRef = useRef(null);

  function handleMouseMove(event) {
    if (!interactive || !cardRef.current) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    if (
      typeof window !== "undefined" &&
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }

    const rect = cardRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const px = x / rect.width - 0.5;
    const py = y / rect.height - 0.5;

    // Max 6 degrees tilt on desktop cursor hover
    const rx = (-py * 6).toFixed(2);
    const ry = (px * 6).toFixed(2);

    cardRef.current.style.setProperty("--rx", `${rx}deg`);
    cardRef.current.style.setProperty("--ry", `${ry}deg`);
    cardRef.current.style.setProperty("--mx", `${x.toFixed(1)}px`);
    cardRef.current.style.setProperty("--my", `${y.toFixed(1)}px`);
    cardRef.current.style.setProperty("--sheen-opacity", "1");
  }

  function handleMouseLeave() {
    if (!cardRef.current) return;
    cardRef.current.style.setProperty("--rx", "0deg");
    cardRef.current.style.setProperty("--ry", "0deg");
    cardRef.current.style.setProperty("--sheen-opacity", "0");
  }

  const bottomTint = tintHex
    ? {
        backgroundImage: `radial-gradient(120% 70% at 50% 105%, ${tintHex}22 0%, transparent 65%), linear-gradient(180deg, #0E0E0F 0%, #161617 100%)`,
      }
    : undefined;

  return (
    <Component
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={bottomTint}
      className={`glass-card ${interactive ? "glass-card-tilt" : ""} ${className}`}
      {...props}
    >
      {interactive && <span className="glass-sheen" aria-hidden="true" />}
      <div className="relative z-10">{children}</div>
    </Component>
  );
}
