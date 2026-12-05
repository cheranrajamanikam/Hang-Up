/**
 * POST/GET /api/share — Android Web Share Target v2 handler passing shared text or transient screenshot blobs to /share.
 */
import { NextResponse } from "next/server";
import { MAX_AUDIO_BYTES, MAX_INPUT_CHARS } from "@/lib/config";

export const maxDuration = 30;

function getPublicOrigin(request) {
  try {
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwardedHost || request.headers.get("host")?.split(",")[0]?.trim();
    const proto =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      (host && !host.startsWith("localhost") && !host.startsWith("127.0.0.1")
        ? "https"
        : "http");

    if (host && !host.startsWith("0.0.0.0")) {
      return `${proto}://${host}`;
    }
  } catch {
    // Fall back to request URL origin
  }
  return new URL(request.url).origin;
}

/**
 * Web Share Target v2 endpoint supporting both shared text/URLs and shared screenshot images.
 * Never persists shared images on the server; passes them transiently to /share via sessionStorage bridge.
 */
export async function POST(request) {
  const origin = getPublicOrigin(request);
  try {
    const formData = await request.formData();
    const title = String(formData.get("title") || "").trim();
    const text = String(formData.get("text") || "").trim();
    const url = String(formData.get("url") || "").trim();
    const imageFile = formData.get("image");

    if (
      imageFile &&
      typeof imageFile !== "string" &&
      typeof imageFile.arrayBuffer === "function" &&
      imageFile.size > 0
    ) {
      if (imageFile.size > MAX_AUDIO_BYTES) {
        return NextResponse.redirect(new URL("/share?imageTooLarge=1", origin), 303);
      }

      const bytes = Buffer.from(await imageFile.arrayBuffer());
      const mimeType = imageFile.type || "image/jpeg";
      const dataUrl = `data:${mimeType};base64,${bytes.toString("base64")}`;

      const html = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Opening HangUp...</title></head>
  <body style="background:#050505;color:#fff;font-family:sans-serif;padding:24px;">
    <p>Opening shared screenshot in HangUp...</p>
    <script>
      try {
        sessionStorage.setItem("hangup_shared_image", ${JSON.stringify(dataUrl)});
      } catch (e) {}
      window.location.replace("/share?sharedImage=1");
    </script>
  </body>
</html>`;

      return new NextResponse(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    const params = new URLSearchParams();
    if (title) params.set("title", title.slice(0, MAX_INPUT_CHARS));
    if (text) params.set("text", text.slice(0, MAX_INPUT_CHARS));
    if (url) params.set("url", url.slice(0, MAX_INPUT_CHARS));

    const query = params.toString();
    const target = query ? `/share?${query}` : "/share";
    return NextResponse.redirect(new URL(target, origin), 303);
  } catch {
    return NextResponse.redirect(new URL("/share", origin), 303);
  }
}

export async function GET(request) {
  const origin = getPublicOrigin(request);
  const incomingUrl = new URL(request.url);
  const query = incomingUrl.searchParams.toString();
  return NextResponse.redirect(new URL(query ? `/share?${query}` : "/share", origin), 303);
}
