"use client";

import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

/**
 * Copyright Year — isolated client component.
 *
 * Under `cacheComponents: true`, reading `new Date()` during prerender fails the
 * build, so the year cannot be computed in the footer's server render. This
 * component resolves it on the client and renders the build-year fallback during
 * SSR via `useSyncExternalStore`, avoiding a hydration mismatch.
 */
const BUILD_YEAR = new Date().getFullYear();

function getYearSnapshot() {
  return new Date().getFullYear();
}

function getServerYearSnapshot() {
  return BUILD_YEAR;
}

export function CopyrightYear() {
  const year = useSyncExternalStore(
    emptySubscribe,
    getYearSnapshot,
    getServerYearSnapshot
  );

  // `BUILD_YEAR` is evaluated at module init, which is build time on the server
  // but visit time in the browser bundle. Across a New Year boundary those can
  // disagree, so suppress hydration warnings for this text only; the client
  // snapshot immediately corrects the value on the post-hydration render.
  return <span suppressHydrationWarning>{year}</span>;
}
