/**
 * Standalone sign-in / sign-up page with Guest fallback for mobile and desktop bookmarks.
 */
"use client";

import { useRouter } from "next/navigation";
import AuthModal from "@/components/AuthModal";

export default function LoginPage() {
  const router = useRouter();

  return (
    <AuthModal
      isOpen={true}
      standalone={true}
      onClose={() => router.push("/")}
      onAuthSuccess={() => router.push("/")}
    />
  );
}
