const key = "origin.analytics.consent.v1";
const change = "origin:analytics-consent";
const lifetime = 180 * 24 * 60 * 60 * 1000;
type Choice = "accepted" | "declined";
type Preference = { choice: Choice; decidedAt: number };
let temporary: Preference | undefined;

export function browserOptOut() {
  const id = process.env.NEXT_PUBLIC_GA_ID?.trim();
  return navigator.doNotTrack === "1" ||
    !!(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl ||
    !!Reflect.get(window, "ga-disable-" + id);
}

function preference(): Preference | undefined {
  try {
    const value = temporary ?? JSON.parse(localStorage.getItem(key) ?? "null");
    if (value?.choice !== "accepted" && value?.choice !== "declined") return;
    const age = Date.now() - value.decidedAt;
    if (Number.isSafeInteger(value.decidedAt) && age >= 0 && age < lifetime) return value;
  } catch {
    // Unreadable or malformed storage never grants permission.
  }
}

export function consentState() {
  return browserOptOut() ? "opted-out" : preference()?.choice ?? "pending";
}

export function grantedSince() {
  const value = preference();
  return value?.choice === "accepted" && !browserOptOut() ? value.decidedAt : undefined;
}

export function chooseAnalytics(choice: Choice) {
  const value = { choice, decidedAt: Date.now() };
  try {
    localStorage.setItem(key, JSON.stringify(value));
    temporary = undefined;
  } catch {
    temporary = value;
    // If quota prevents a write, discard a previously stored grant.
    try { localStorage.removeItem(key); } catch { /* storage blocked */ }
  }
  window.dispatchEvent(new Event(change));
}

export function subscribeConsent(refresh: () => void) {
  let timeout: number | undefined;
  function schedule() {
    window.clearTimeout(timeout);
    const choice = preference();
    if (choice) {
      const remaining = choice.decidedAt + lifetime - Date.now();
      timeout = window.setTimeout(update, Math.min(remaining, 2_147_483_647));
    }
  }
  function update() {
    schedule();
    refresh();
  }
  function storage(event: StorageEvent) {
    if (event.key === key || event.key === null) {
      temporary = undefined;
      update();
    }
  }
  schedule();
  window.addEventListener(change, update);
  window.addEventListener("storage", storage);
  window.addEventListener("pageshow", update);
  window.addEventListener("focus", update);
  return () => {
    window.clearTimeout(timeout);
    window.removeEventListener(change, update);
    window.removeEventListener("storage", storage);
    window.removeEventListener("pageshow", update);
    window.removeEventListener("focus", update);
  };
}

export function clearAnalyticsStorage() {
  try { localStorage.removeItem("origin.ga.orders"); } catch { /* storage blocked */ }
  try {
    const domains = new Set(["", location.hostname, location.hostname.replace(/^www\./, "")]);
    const paths = new Set(["/"]);
    let path = "";
    for (const segment of location.pathname.split("/").filter(Boolean)) {
      if (!/^[a-z0-9-]+$/i.test(segment)) break;
      path += "/" + segment;
      paths.add(path);
      paths.add(path + "/");
    }
    for (const part of document.cookie.split(";")) {
      const name = part.trim().split("=")[0];
      if (!/^(_ga(?:_[\w-]+)?|_gid|_gat(?:_[\w-]+)?)$/.test(name)) continue;
      for (const domain of domains) {
        for (const path of paths) {
          document.cookie = name + "=; Max-Age=0; Path=" + path + "; SameSite=Lax" + (domain ? "; Domain=" + domain : "");
        }
      }
    }
  } catch {
    // A browser may block access to cookies entirely.
  }
}
