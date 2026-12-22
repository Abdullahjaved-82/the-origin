"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { chooseAnalytics, consentState, subscribeConsent } from "@/lib/analyticsConsent";
import "./cookie-preferences.css";

export function CookiePreferences({ privacyPublished, inline = false }: {
  privacyPublished: boolean;
  inline?: boolean;
}) {
  const choice = useSyncExternalStore(subscribeConsent, consentState, () => "loading" as const);
  const [editing, setEditing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const show = editing || choice === "pending";
  const optedOut = choice === "opted-out";

  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    if (editing) element.focus({ preventScroll: !inline });
    if (inline) return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty("--consent-height", element.offsetHeight + "px");
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--consent-height");
    };
  }, [editing, show, inline]);

  function close() {
    setEditing(false);
    if (editing) trigger.current?.focus({ preventScroll: true });
  }
  function decide(next: "accepted" | "declined") {
    chooseAnalytics(next);
    close();
  }

  return (
    <>
      <button ref={trigger} type="button" className="cookie-preferences"
        aria-expanded={show} onClick={() => {
          if (show) panel.current?.focus();
          else setEditing(true);
        }}>
        Cookie preferences
      </button>
      {show && (
        <section ref={panel} tabIndex={-1} aria-label="Cookie preferences"
          className={inline ? "consent-banner consent-inline" : "consent-banner"}
          onKeyDown={(event) => { if (editing && event.key === "Escape") close(); }}>
          <div>
            <p>We use optional analytics cookies to understand how you use our website and improve your shopping experience.</p>
            {privacyPublished && <Link href="/policies/privacy" prefetch={false}>Privacy Policy</Link>}
            {editing && <p className="consent-status">
              {optedOut ? "Your browser has opted out of analytics." :
                choice === "accepted" ? "Analytics are currently on." : "Analytics are currently off."}
            </p>}
          </div>
          <div className="consent-actions">
            <button type="button" disabled={optedOut} onClick={() => decide("accepted")}>Accept analytics</button>
            <button type="button" onClick={() => decide("declined")}>Decline</button>
          </div>
          {editing && <button type="button" className="consent-close" aria-label="Close cookie preferences" onClick={close}>×</button>}
        </section>
      )}
    </>
  );
}
