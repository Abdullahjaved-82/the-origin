import { Splash } from "./Splash";
import { SPLASH_INIT_SCRIPT } from "./splash-init";

/** Homepage-only mount point for the decorative first-visit splash. */
export function SplashGate() {
  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: SPLASH_INIT_SCRIPT }}
      />
      <Splash />
    </>
  );
}
