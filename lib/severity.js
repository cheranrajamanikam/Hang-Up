/**
 * Shared severity styling and verdict display tokens.
 * Monochrome base with color reserved strictly for severity signals + icon + label.
 */

export const SEVERITY_COLORS = {
  Critical: "#FF5A2C",
  High: "#FF8A3D",
  Medium: "#F5A524",
  Low: "#D9DEE3",
  Safe: "#22C55E",
};

export function getVerdictTheme(result) {
  const score = Number(result?.risk_score ?? 0);
  const verdict = result?.verdict;

  if (verdict === "SCAM_LIKELY" || score >= 70) {
    return {
      level: "RED",
      bannerTitle: "THIS LOOKS LIKE A SCAM",
      chipLabel: score >= 85 ? "Critical" : "High",
      accentHex: score >= 85 ? SEVERITY_COLORS.Critical : SEVERITY_COLORS.High,
      badgeBg: "bg-[#FF5A2C]/15 border-[#FF5A2C]/40 text-[#FF8C6B]",
      bannerClass:
        "border-[#FF5A2C]/45 bg-gradient-to-b from-[#FF5A2C]/18 via-[#140B09] to-[#0E0E0F]",
      dotClass: "bg-[#FF5A2C]",
    };
  }

  if (verdict === "SUSPICIOUS" || score >= 50) {
    return {
      level: "AMBER",
      bannerTitle: "BE CAREFUL",
      chipLabel: "Medium",
      accentHex: SEVERITY_COLORS.Medium,
      badgeBg: "bg-[#F5A524]/15 border-[#F5A524]/40 text-[#FBC15E]",
      bannerClass:
        "border-[#F5A524]/45 bg-gradient-to-b from-[#F5A524]/16 via-[#16120B] to-[#0E0E0F]",
      dotClass: "bg-[#F5A524]",
    };
  }

  return {
    level: "GREEN",
    bannerTitle: "NO STRONG SCAM SIGNS",
    chipLabel: "Low",
    accentHex: SEVERITY_COLORS.Safe,
    badgeBg: "bg-[#22C55E]/15 border-[#22C55E]/35 text-[#6EE7A0]",
    bannerClass:
      "border-[#22C55E]/40 bg-gradient-to-b from-[#22C55E]/14 via-[#0B140E] to-[#0E0E0F]",
    dotClass: "bg-[#22C55E]",
  };
}

export function getTacticSeverityStyle(severity) {
  switch (severity) {
    case "Critical":
      return {
        hex: SEVERITY_COLORS.Critical,
        pillClass: "bg-[#FF5A2C]/15 text-[#FF8C6B] border border-[#FF5A2C]/40",
        highlightClass: "bg-[#FF5A2C]/20 border-b-2 border-[#FF5A2C] text-white",
      };
    case "High":
      return {
        hex: SEVERITY_COLORS.High,
        pillClass: "bg-[#FF8A3D]/15 text-[#FFB078] border border-[#FF8A3D]/40",
        highlightClass: "bg-[#FF8A3D]/20 border-b-2 border-[#FF8A3D] text-white",
      };
    case "Medium":
      return {
        hex: SEVERITY_COLORS.Medium,
        pillClass: "bg-[#F5A524]/15 text-[#FBC15E] border border-[#F5A524]/40",
        highlightClass: "bg-[#F5A524]/20 border-b-2 border-[#F5A524] text-white",
      };
    default:
      return {
        hex: SEVERITY_COLORS.Low,
        pillClass: "bg-[#D9DEE3] text-[#111214] border border-[#D9DEE3]",
        highlightClass: "bg-white/15 border-b-2 border-[#D9DEE3] text-white",
      };
  }
}
