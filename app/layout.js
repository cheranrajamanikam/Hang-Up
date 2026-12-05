/**
 * Root application layout: configures Poppins font, mobile safe viewport, PWA metadata,
 * and shared ambient dark-glass canvas.
 */

import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata = {
  title: "HangUp — AI Anti-Scam Co-Pilot",
  description:
    "Spot and stop Indian phone, video-call, and message scams during the hook stage. Audio is never stored; only text is analyzed.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "HangUp",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#050505",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={poppins.variable}>
      <body className="min-h-[100dvh] bg-[#050505] text-[#F5F5F7] antialiased selection:bg-white selection:text-black">
        <div className="light-beams" aria-hidden="true">
          <div className="light-beam-top" />
          <div className="light-beam-bottom" />
        </div>
        <div className="relative z-10 min-h-[100dvh] flex flex-col">{children}</div>
      </body>
    </html>
  );
}
