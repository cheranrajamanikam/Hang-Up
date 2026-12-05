/**
 * Client-side screenshot compression utility.
 * Resizes images so the largest dimension is <= 1600px and compresses below 2 MB.
 * Handles massive Android camera photos and unsupported HEIC/HEIF files with calm errors.
 */

const TARGET_MAX_DIM = 1600;
const TARGET_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_RAW_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB mobile memory guard

function isHeicFile(file) {
  const type = String(file?.type || "").toLowerCase();
  const name = String(file?.name || "").toLowerCase();
  return (
    type === "image/heic" ||
    type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

function loadImageElement(objectUrl, wasHeic) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          wasHeic
            ? "This HEIC/HEIF photo could not be decoded in your browser. Please take a JPG/PNG screenshot or paste the message text."
            : "Could not read this image. Please try a JPG, PNG, or WebP screenshot or paste the text."
        )
      );
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Image compression failed."));
        else resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const commaIdx = result.indexOf(",");
      if (commaIdx === -1) reject(new Error("Could not encode image."));
      else resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error("Could not read compressed image."));
    reader.readAsDataURL(blob);
  });
}

export async function compressScreenshot(fileOrBlob) {
  if (!fileOrBlob || typeof fileOrBlob.size !== "number") {
    throw new Error("Please select a valid image file.");
  }
  if (fileOrBlob.size === 0) {
    throw new Error("Selected image is empty. Please pick another screenshot.");
  }
  if (fileOrBlob.size > MAX_RAW_INPUT_BYTES) {
    throw new Error(
      "Image file is very large (over 25 MB). Please crop it or paste the message text."
    );
  }

  const heic = isHeicFile(fileOrBlob);
  if (fileOrBlob.type && !fileOrBlob.type.startsWith("image/") && !heic) {
    throw new Error("Only image screenshots (JPG, PNG, WebP) are supported.");
  }

  const objectUrl = URL.createObjectURL(fileOrBlob);
  try {
    const img = await loadImageElement(objectUrl, heic);
    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    if (!origW || !origH) {
      throw new Error("Screenshot appears empty or corrupted.");
    }

    const scale = Math.min(1, TARGET_MAX_DIM / Math.max(origW, origH));
    const width = Math.max(1, Math.round(origW * scale));
    const height = Math.max(1, Math.round(origH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas is unavailable in this browser.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    let blob = await canvasToBlob(canvas, 0.86);
    for (const q of [0.72, 0.56, 0.42]) {
      if (blob.size <= TARGET_MAX_BYTES) break;
      blob = await canvasToBlob(canvas, q);
    }

    if (blob.size > TARGET_MAX_BYTES) {
      throw new Error(
        "Image is still over 2 MB after compression. Please crop or use a smaller screenshot."
      );
    }

    const base64 = await blobToBase64(blob);
    return {
      base64,
      mimeType: "image/jpeg",
      byteLength: blob.size,
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
