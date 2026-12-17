"use client";

import { useActionState, useState } from "react";
import { login } from "../actions";

const inputStyle = "mt-2 h-12 w-full border border-border bg-surface/60 px-4 text-base placeholder:text-text-muted focus:border-brand-accent focus:outline-2 focus:outline-brand-accent/25 sm:text-sm";

export function LoginForm() {
  const [error, submit, pending] = useActionState(login, null);
  const [email, setEmail] = useState("");
  const [visible, setVisible] = useState(false);

  return (
    <form action={submit} className="mt-9 space-y-6" aria-busy={pending}>
      <div>
        <label htmlFor="email" className="text-sm font-medium">Email address</label>
        <input id="email" name="email" type="email" autoComplete="username"
          value={email} onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com" required maxLength={254} className={inputStyle} />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-medium">Password</label>
        <div className="relative">
          <input id="password" name="password" type={visible ? "text" : "password"}
            autoComplete="current-password" placeholder="Enter your password" required
            maxLength={1024} className={`${inputStyle} pr-14`} />
          <button type="button" onClick={() => setVisible(!visible)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute right-0 bottom-0 grid size-12 cursor-pointer place-items-center text-text-secondary hover:text-brand-primary">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {visible && <path d="m3 3 18 18" />}
            </svg>
          </button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <button type="submit" disabled={pending}
        className="mt-2 flex min-h-13 w-full cursor-pointer items-center justify-center gap-4 bg-brand-primary text-xs font-medium tracking-[0.2em] text-canvas uppercase transition-colors hover:bg-brand-primary-hover disabled:cursor-wait disabled:opacity-70">
        {pending ? "Signing in…" : "Sign in"}
        <svg width="19" height="16" viewBox="0 0 20 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <path d="M1 8h17m-6-6 6 6-6 6" />
        </svg>
      </button>
    </form>
  );
}
