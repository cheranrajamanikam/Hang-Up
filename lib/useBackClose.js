"use client";

import { useEffect, useRef } from "react";

/**
 * Integrates modals and full-screen overlays with the Android hardware/browser Back button
 * and desktop Escape key so pressing Back closes the dialog instead of exiting the app.
 */
export function useBackClose(isOpen, onClose, modalId = "modal") {
  const onCloseRef = useRef(onClose);
  const pushedRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return undefined;

    if (!pushedRef.current) {
      try {
        window.history.pushState({ hangupOverlay: modalId }, "");
        pushedRef.current = true;
      } catch {
        // Ignore history restrictions
      }
    }

    function handlePopState() {
      if (pushedRef.current) {
        pushedRef.current = false;
        onCloseRef.current?.();
      }
    }

    function handleKeyDown(e) {
      if (e.key === "Escape") {
        onCloseRef.current?.();
      }
    }

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("keydown", handleKeyDown);
      if (pushedRef.current) {
        pushedRef.current = false;
        try {
          if (window.history.state?.hangupOverlay === modalId) {
            window.history.back();
          }
        } catch {
          // Ignore
        }
      }
    };
  }, [isOpen, modalId]);
}
