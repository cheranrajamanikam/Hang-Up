"use client";

import { Component } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

/**
 * Reusable React error boundary around complex client sections
 * (3D Shield, Call Demo, History, and PDF export actions).
 */
export default class SectionErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.warn(`[hangup][section:${this.props.name || "ui"}]`, error?.name || "Error");
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div
          role="alert"
          className="mx-auto max-w-3xl rounded-[28px] bg-[#0E0E0F] border border-white/10 p-6 text-center space-y-4"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FF5A2C]/15 text-[#FF5A2C]">
            <AlertTriangle size={20} />
          </div>
          <h2 className="text-lg font-semibold text-white">
            {this.props.title || "This section could not load right now"}
          </h2>
          <p className="text-sm text-[#B4B8C2]">
            You can tap below to reload this panel or return to the Check tab.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="inline-flex items-center gap-2 rounded-full bg-white text-black font-semibold px-5 py-2.5 min-h-[48px] text-sm cursor-pointer"
          >
            <RotateCcw size={15} />
            <span>Reload section</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
