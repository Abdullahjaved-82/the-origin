"use client";

import { useSyncExternalStore } from "react";
import { Logo } from "./Logo";
import { SPLASH_ROOT_ATTRIBUTE } from "./splash-init";
import "./splash.css";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [SPLASH_ROOT_ATTRIBUTE],
  });
  return () => observer.disconnect();
}

function getSnapshot() {
  return document.documentElement.getAttribute(SPLASH_ROOT_ATTRIBUTE) === "play";
}

// The server always emits the hidden-by-default overlay; the inline gate script
// in `SplashGate` decides before first paint whether it becomes visible.
function getServerSnapshot() {
  return true;
}

/**
 * Decorative first-visit brand intro for the homepage only.
 * Visibility is driven by the root attribute set and cleared by the inline
 * gate script, which also owns dismissal and the failsafe timeout.
 */
export function Splash() {
  const active = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (!active) return null;

  return (
    <div className="origin-splash" aria-hidden="true" data-splash-overlay="">
      <div className="origin-splash__inner">
        <Logo href="" size="lg" showTagline={false} className="splash-logo" />
        <p className="splash-tagline">Because You Matter</p>
      </div>
    </div>
  );
}
