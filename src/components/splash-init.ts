/** Total intro length, matching the CSS timeline (0–1400ms). */
export const SPLASH_DURATION_MS = 1400;
/** JS failsafe that removes the overlay even if CSS animation events fail. */
export const SPLASH_TIMEOUT_MS = SPLASH_DURATION_MS + 50;
export const SPLASH_ROOT_ATTRIBUTE = "data-origin-splash";

/**
 * Session guard and early dismissal for the homepage splash. Runs
 * synchronously in the initial HTML before the homepage content is parsed, so
 * the overlay can paint on the very first frame and Escape / click / tap work
 * even before React hydrates. On client-side navigations inserted scripts do
 * not run.
 *
 * Skips the intro when reduced motion is requested, when the session already
 * saw it, or when sessionStorage is unavailable (fails safe).
 */
export const SPLASH_INIT_SCRIPT = `(function(){try{var r=document.documentElement,m=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(m)return;var k="the-origin:splash:v1";if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,"1");var done=false;function stop(){if(done)return;done=true;r.removeAttribute("${SPLASH_ROOT_ATTRIBUTE}");document.removeEventListener("keydown",onKey);document.removeEventListener("click",onClick);}function onKey(e){if(e.key==="Escape"||e.key==="Esc")stop();}function onClick(e){var t=e.target;if(t&&t.closest&&t.closest("[data-splash-overlay]"))stop();}document.addEventListener("keydown",onKey);document.addEventListener("click",onClick);r.setAttribute("${SPLASH_ROOT_ATTRIBUTE}","play");setTimeout(stop,${SPLASH_TIMEOUT_MS});}catch(e){}})();`;
