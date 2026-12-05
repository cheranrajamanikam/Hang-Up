/**
 * Client-side summary exporters (lazy jsPDF with Noto Sans Tamil/Devanagari/Malayalam shaping, TXT, JSON).
 * Includes Android download fallback via Blob anchor -> Web Share API -> new tab preview.
 */

const FONT_SOURCES = [
  { family: "HangUpNoto", url: "/fonts/NotoSans-Regular.ttf" },
  { family: "HangUpNotoTamil", url: "/fonts/NotoSansTamil-Regular.ttf" },
  { family: "HangUpNotoHindi", url: "/fonts/NotoSansDevanagari-Regular.ttf" },
  { family: "HangUpNotoMalayalam", url: "/fonts/NotoSansMalayalam-Regular.ttf" },
];

let fontsLoadedPromise = null;

export async function ensurePdfFontsLoaded() {
  if (typeof window === "undefined" || typeof FontFace === "undefined") return;
  if (!fontsLoadedPromise) {
    fontsLoadedPromise = Promise.all(
      FONT_SOURCES.map(async ({ family, url }) => {
        try {
          const face = new FontFace(family, `url(${url})`);
          const loaded = await face.load();
          document.fonts.add(loaded);
        } catch {
          // Fall back gracefully to system fonts if a font fails to fetch
        }
      })
    );
  }
  await fontsLoadedPromise;
  await document.fonts?.ready?.catch(() => {});
}

const PDF_FONT_STACK =
  '"HangUpNoto", "HangUpNotoTamil", "HangUpNotoHindi", "HangUpNotoMalayalam", system-ui, sans-serif';

function wrapLines(ctx, text, maxWidth) {
  const paragraphs = String(text || "").split(/\r?\n/);
  const lines = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Handle ultra-long unbroken tokens/URLs
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = "";
          for (const ch of Array.from(word)) {
            if (ctx.measureText(chunk + ch).width > maxWidth) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Renders one or more HangUp entries onto crisp 1240x1754 A4 canvases using HarfBuzz-shaped Noto Sans.
 */
export async function renderPdfCanvasPages(entries) {
  await ensurePdfFontsLoaded();

  const W = 1240;
  const H = 1754;
  const margin = 80;
  const maxWidth = W - margin * 2;
  const pages = [];

  function createPage(pageNum) {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, H);

    // Header bar
    ctx.fillStyle = "#0B0B0D";
    ctx.fillRect(0, 0, W, 110);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `600 32px ${PDF_FONT_STACK}`;
    ctx.fillText("HangUp — Fraud Shield Summary", margin, 64);

    ctx.fillStyle = "#A1A1AA";
    ctx.font = `400 18px ${PDF_FONT_STACK}`;
    ctx.fillText(`Page ${pageNum} • Generated ${new Date().toLocaleString()}`, margin, 94);

    return { canvas, ctx, y: 155 };
  }

  let current = createPage(1);
  pages.push(current.canvas);

  function ensureSpace(neededHeight) {
    if (current.y + neededHeight > H - 80) {
      current = createPage(pages.length + 1);
      pages.push(current.canvas);
    }
  }

  function drawBlock(label, value, { bold = false, size = 22, color = "#18181B" } = {}) {
    const ctx = current.ctx;
    if (label) {
      ensureSpace(34);
      ctx.fillStyle = "#52525B";
      ctx.font = `600 18px ${PDF_FONT_STACK}`;
      ctx.fillText(label.toUpperCase(), margin, current.y);
      current.y += 28;
    }

    ctx.fillStyle = color;
    ctx.font = `${bold ? 600 : 400} ${size}px ${PDF_FONT_STACK}`;
    const lines = wrapLines(ctx, value || "-", maxWidth);
    const lineHeight = Math.round(size * 1.48);

    for (const line of lines) {
      ensureSpace(lineHeight + 8);
      current.ctx.fillStyle = color;
      current.ctx.font = `${bold ? 600 : 400} ${size}px ${PDF_FONT_STACK}`;
      current.ctx.fillText(line, margin, current.y);
      current.y += lineHeight;
    }
    current.y += 14;
  }

  entries.forEach((entry, idx) => {
    const r = entry.result || {};
    const summary = r.summary || {};

    if (idx > 0) {
      ensureSpace(120);
      current.ctx.strokeStyle = "#D4D4D8";
      current.ctx.lineWidth = 2;
      current.ctx.beginPath();
      current.ctx.moveTo(margin, current.y);
      current.ctx.lineTo(W - margin, current.y);
      current.ctx.stroke();
      current.y += 38;
    }

    const badgeColor =
      r.risk_score >= 70 ? "#D93814" : r.risk_score >= 50 ? "#B45309" : "#15803D";

    drawBlock(
      `${(entry.type || "message").toUpperCase()} • ${entry.timestamp || ""} • ${entry.language || "en-IN"}`,
      `${entry.title || r.scam_type || "Check"} — ${r.verdict || ""} (${r.risk_score ?? 0}/100)`,
      { bold: true, size: 26, color: badgeColor }
    );

    drawBlock("What to do", summary.what_to_do || r.main_instruction, {
      bold: true,
      size: 23,
    });
    drawBlock("What happened", summary.what_happened || r.why_simple, { size: 21 });
    drawBlock(
      "Tactics spotted",
      summary.tactics_summary ||
        (Array.isArray(r.tactics) && r.tactics.length > 0
          ? r.tactics.map((t) => `${t.name} ("${t.quote}")`).join("; ")
          : "No strong manipulation phrases matched."),
      { size: 20 }
    );
    drawBlock("What to say", r.say_this, { size: 20 });
    drawBlock(
      entry.type === "call" ? "Full Call Transcript" : "Message / Extracted Text",
      entry.text,
      { size: 19, color: "#3F3F46" }
    );
  });

  // Footer note on final page
  ensureSpace(40);
  current.ctx.fillStyle = "#52525B";
  current.ctx.font = `400 16px ${PDF_FONT_STACK}`;
  current.ctx.fillText(
    "Report cyber fraud in India: Call 1930 | cybercrime.gov.in | Chakshu: sancharsaathi.gov.in",
    margin,
    H - 38
  );

  return pages;
}

async function triggerFileDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    // Fallback for restricted Android in-app browsers / webviews
    try {
      const file = new File([blob], filename, {
        type: blob.type || "application/octet-stream",
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        return true;
      }
    } catch {
      // Ignore share cancellation and try opening in new tab
    }

    try {
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 8000);
      return true;
    } catch {
      URL.revokeObjectURL(url);
      return false;
    }
  }
}

export async function downloadEntriesPdf(entries, filename = "hangup-summary.pdf") {
  if (!Array.isArray(entries) || entries.length === 0) return;
  const [{ jsPDF }, canvases] = await Promise.all([
    import("jspdf"),
    renderPdfCanvasPages(entries),
  ]);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  canvases.forEach((canvas, idx) => {
    if (idx > 0) doc.addPage();
    const imgData = canvas.toDataURL("image/jpeg", 0.92);
    doc.addImage(imgData, "JPEG", 0, 0, 210, 297);
  });

  const pdfBlob = doc.output("blob");
  await triggerFileDownload(pdfBlob, filename);
}

export async function downloadEntryTxt(entry) {
  const r = entry.result || {};
  const summary = r.summary || {};
  const lines = [
    "HangUp — Fraud Shield Summary",
    `Type: ${entry.type || "message"}`,
    `Date: ${entry.createdAt || entry.timestamp || ""}`,
    `Language: ${entry.language || "en-IN"}`,
    `Verdict: ${r.verdict} (${r.risk_score}/100)`,
    `Classification: ${r.scam_type}`,
    "",
    `What to do: ${summary.what_to_do || r.main_instruction || ""}`,
    `Why: ${r.why_simple || ""}`,
    `What happened: ${summary.what_happened || ""}`,
    `Tactics: ${
      summary.tactics_summary ||
      (r.tactics || []).map((t) => `${t.name} ["${t.quote}"]`).join("; ")
    }`,
    `What to say: ${r.say_this || ""}`,
    "",
    entry.type === "call" ? "Full Call Transcript:" : "Message Text:",
    entry.text || "",
    "",
    "Helplines (India): Call 1930 | cybercrime.gov.in | Chakshu: sancharsaathi.gov.in",
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  await triggerFileDownload(blob, `hangup-${entry.type || "check"}-${entry.id}.txt`);
}

export async function downloadAllEntriesJson(entries) {
  const payload = entries.map((e) => ({
    id: e.id,
    type: e.type || "message",
    title: e.title || e.result?.scam_type,
    language: e.language || "en-IN",
    created_at: e.createdAt || e.timestamp,
    verdict: e.result?.verdict,
    risk_score: e.result?.risk_score,
    stage_reached: e.result?.stage_reached,
    transcript_or_text: e.text,
    summary: e.result?.summary,
    tactics: e.result?.tactics,
  }));
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  await triggerFileDownload(blob, "hangup-all-summaries.json");
}
