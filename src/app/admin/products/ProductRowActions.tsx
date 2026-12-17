"use client";

import { useTransition } from "react";
import { setPublication } from "./actions";

/**
 * Publish / unpublish / archive controls for one row.
 *
 * Each button calls a Server Action that sends only an id and a status; the API
 * re-verifies the admin session and invalidates the product cache.
 */
export function ProductRowActions({
  id,
  status,
}: {
  id: string;
  status: "draft" | "published" | "archived";
}) {
  const [pending, startTransition] = useTransition();

  const run = (next: "draft" | "published" | "archived") => {
    startTransition(async () => {
      const result = await setPublication(id, next);
      if (result.message) window.alert(result.message);
    });
  };

  const button =
    "cursor-pointer border border-border px-3 py-1.5 text-[10px] font-medium tracking-[0.14em] uppercase transition-colors hover:border-brand-accent hover:text-brand-primary disabled:cursor-wait disabled:opacity-50";

  return (
    <div className="flex flex-wrap gap-2" aria-busy={pending}>
      <a
        href={`/admin/products/${id}`}
        className="border border-brand-accent bg-brand-accent/10 px-3 py-1.5 text-[10px] font-medium tracking-[0.14em] text-brand-primary uppercase transition-colors hover:bg-brand-accent/20"
      >
        Edit
      </a>
      {status !== "published" && (
        <button type="button" disabled={pending} onClick={() => run("published")} className={button}>
          Publish
        </button>
      )}
      {status === "published" && (
        <button type="button" disabled={pending} onClick={() => run("draft")} className={button}>
          Unpublish
        </button>
      )}
      {status !== "archived" && (
        <button type="button" disabled={pending} onClick={() => run("archived")} className={button}>
          Archive
        </button>
      )}
    </div>
  );
}
