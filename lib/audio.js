/**
 * Client-side audio capture and playback utilities tuned for Android Chrome, Samsung Internet,
 * Firefox, iOS Safari, and desktop browsers.
 * - Recording: picks MIME type via MediaRecorder.isTypeSupported (opus/mp4/ogg) else 16kHz WAV.
 * - Playback: keeps a single unlocked persistent Audio element and stops cleanly on tab hide.
 */

const SARVAM_SUPPORTED_MIME_TYPES = [
  { mime: "audio/webm;codecs=opus", ext: "webm" },
  { mime: "audio/mp4", ext: "m4a" },
  { mime: "audio/webm", ext: "webm" },
  { mime: "audio/ogg;codecs=opus", ext: "ogg" },
  { mime: "audio/ogg", ext: "ogg" },
  { mime: "audio/wav", ext: "wav" },
];

export function pickSupportedMimeType() {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return null;
  }
  if (typeof MediaRecorder.isTypeSupported !== "function") {
    return null;
  }
  for (const entry of SARVAM_SUPPORTED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(entry.mime)) {
      return entry;
    }
  }
  return null;
}

export function classifyMicError(err) {
  const name = String(err?.name || "");
  const msg = String(err?.message || "").toLowerCase();
  if (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    msg.includes("permission") ||
    msg.includes("denied")
  ) {
    return "Microphone permission was denied. Allow mic access or paste/type the message below.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No microphone was found on this device. Please paste or type the text instead.";
  }
  return "Voice recording is unavailable here. Please type or paste the message instead.";
}

let sharedAudioEl = null;
let sharedAudioUnlocked = false;
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

export function getPersistentAudioElement() {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = "auto";
  }
  return sharedAudioEl;
}

/**
 * Unlocks mobile audio output inside a user click/tap gesture before async TTS fetches complete.
 */
export function unlockAudioOnGesture() {
  if (sharedAudioUnlocked) return;
  const audio = getPersistentAudioElement();
  if (!audio) return;
  try {
    audio.muted = true;
    audio.src = SILENT_WAV_DATA_URI;
    const p = audio.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        audio.pause();
        audio.muted = false;
        sharedAudioUnlocked = true;
      }).catch(() => {
        audio.muted = false;
      });
    }
  } catch {
    audio.muted = false;
  }
}

export function stopAllAudioPlayback() {
  if (sharedAudioEl) {
    try {
      sharedAudioEl.onended = null;
      sharedAudioEl.onerror = null;
      sharedAudioEl.pause();
      sharedAudioEl.currentTime = 0;
    } catch {
      // Ignore cleanup errors
    }
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

/**
 * Encodes Float32 PCM chunks to 16-bit mono WAV at 16 kHz.
 */
function encodePcmToWavBlob(chunks, inputSampleRate, targetSampleRate = 16000) {
  const totalLength = chunks.reduce((acc, arr) => acc + arr.length, 0);
  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  let samples = merged;
  let finalRate = inputSampleRate;
  if (inputSampleRate > targetSampleRate) {
    const ratio = inputSampleRate / targetSampleRate;
    const newLength = Math.max(1, Math.round(merged.length / ratio));
    const resampled = new Float32Array(newLength);
    for (let i = 0; i < newLength; i += 1) {
      const start = Math.floor(i * ratio);
      const end = Math.min(merged.length, Math.floor((i + 1) * ratio));
      let sum = 0;
      let count = 0;
      for (let j = start; j < end; j += 1) {
        sum += merged[j];
        count += 1;
      }
      resampled[i] = count > 0 ? sum / count : merged[start] || 0;
    }
    samples = resampled;
    finalRate = targetSampleRate;
  }

  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  function writeString(pos, str) {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  }

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, finalRate, true);
  view.setUint32(28, finalRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let writePos = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(writePos, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    writePos += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

export async function startAudioCapture() {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    const err = new Error("Microphone is not supported on this browser.");
    err.name = "NotSupportedError";
    throw err;
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      channelCount: 1,
    },
  });

  const mimeChoice = pickSupportedMimeType();

  if (mimeChoice) {
    const chunks = [];
    const recorder = new MediaRecorder(stream, { mimeType: mimeChoice.mime });
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    const stoppedPromise = new Promise((resolve, reject) => {
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mimeChoice.mime });
        resolve({ blob, filename: `voice-clip.${mimeChoice.ext}` });
      };
      recorder.onerror = (err) => {
        stream.getTracks().forEach((t) => t.stop());
        reject(err?.error || new Error("Recording failed."));
      };
    });

    recorder.start(250);

    return {
      mode: mimeChoice.ext,
      stop: () => {
        if (recorder.state !== "inactive") {
          recorder.stop();
        }
        return stoppedPromise;
      },
      cancel: () => {
        try {
          if (recorder.state !== "inactive") {
            recorder.stop();
          }
        } catch {
          // Ignore
        }
        stream.getTracks().forEach((t) => t.stop());
      },
    };
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error("Audio recording is unsupported in this browser.");
  }

  const audioCtx = new AudioCtx();
  const source = audioCtx.createMediaStreamSource(stream);
  const processor = audioCtx.createScriptProcessor(4096, 1, 1);
  const pcmChunks = [];

  processor.onaudioprocess = (event) => {
    const channelData = event.inputBuffer.getChannelData(0);
    pcmChunks.push(new Float32Array(channelData));
  };

  source.connect(processor);
  processor.connect(audioCtx.destination);

  const cleanup = async () => {
    processor.disconnect();
    source.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    const rate = audioCtx.sampleRate || 44100;
    await audioCtx.close().catch(() => {});
    return rate;
  };

  return {
    mode: "wav",
    stop: async () => {
      const rate = await cleanup();
      const blob = encodePcmToWavBlob(pcmChunks, rate, 16000);
      return { blob, filename: "voice-clip.wav" };
    },
    cancel: async () => {
      await cleanup();
    },
  };
}
