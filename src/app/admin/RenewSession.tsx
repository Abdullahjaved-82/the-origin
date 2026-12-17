"use client";

import { useEffect, useRef } from "react";
import { renewSession } from "./actions";

// An expired access token cannot be replaced during Server Component rendering.
// Submit once by POST so the action can rotate both HTTP-only cookies.
export function RenewSession() {
  const form = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);
  useEffect(() => {
    if (submitted.current) return;
    submitted.current = true;
    form.current?.requestSubmit();
  }, []);

  return (
    <form ref={form} action={renewSession} className="grid min-h-dvh place-items-center">
      <button type="submit" className="text-sm underline underline-offset-4">Resume session</button>
    </form>
  );
}
