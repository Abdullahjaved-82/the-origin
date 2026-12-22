import { useRef, useState } from "react";
import { MarketingImage } from "@/components/MarketingImage";
import type { Field } from "./fields";

type Choice = { id: string; name: string };
export function Order({
  items,
  choices,
  products,
  onChange,
}: {
  items: string[];
  choices: Choice[];
  products: boolean;
  onChange: (items: string[]) => void;
}) {
  function move(i: number, to: number) {
    const next = items.slice();
    next.splice(to, 0, ...next.splice(i, 1));
    onChange(next);
  }
  return (
    <div className="cms-order">
      <ol>
        {items.map((id, i) => {
          const label = choices.find((c) => c.id === id)?.name ?? "No longer published";
          return (
            <li key={id}>
              <span>
                {i + 1}. {label}
              </span>
              <button
                type="button"
                disabled={!i}
                onClick={() => move(i, i - 1)}
                aria-label={"Move " + label + " up"}
              >
                ↑
              </button>
              <button
                type="button"
                disabled={i === items.length - 1}
                onClick={() => move(i, i + 1)}
                aria-label={"Move " + label + " down"}
              >
                ↓
              </button>
              {products && (
                <button
                  type="button"
                  onClick={() => onChange(items.filter((x) => x !== id))}
                  aria-label={"Remove " + label}
                >
                  Remove
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {products && items.length < 4 && (
        <select
          aria-label="Add featured product"
          value=""
          onChange={(e) => onChange([...items, e.target.value])}
        >
          <option value="" disabled>
            Choose a product…
          </option>
          {choices
            .filter((c) => !items.includes(c.id))
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </select>
      )}
    </div>
  );
}

export function Photo({
  field,
  src,
  busy,
  setBusy,
  change,
}: {
  field: Field;
  src?: string;
  busy: boolean;
  setBusy: (v: boolean) => void;
  change: (id: string, url: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [retry, setRetry] = useState<File>();
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  async function upload(file?: File) {
    if (!file || busy) return;
    setRetry(undefined);
    if (
      file.size > 4194304 ||
      !file.size ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type)
    ) {
      setError("Choose a JPEG, PNG or WebP image up to 4 MiB.");
      return;
    }
    setWorking(true);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/admin/images?purpose=website", {
        method: "POST",
        body: file,
        headers: { "Content-Type": file.type, "X-Origin-Upload": "1" },
      });
      const data = await response.json();
      if (!response.ok || !data.id || !data.url) {
        setError(data.error?.message ?? "Upload failed. Please retry.");
        setRetry(file);
        return;
      }
      change(data.id, data.url);
    } catch {
      setRetry(file);
      setError("We couldn’t upload this photo. Check your connection and retry.");
    } finally {
      setWorking(false);
      setBusy(false);
    }
  }
  return (
    <div
      className="cms-upload"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void upload(e.dataTransfer.files[0]);
      }}
    >
      {(src || field.fallback) && (
        <MarketingImage
          width={520}
          height={320}
          unoptimized
          src={src ?? ""}
          fallback={field.fallback}
          alt={field.label + " preview"}
        />
      )}
      <div>
        <small>{field.hint}</small>
        <input
          type="file"
          hidden
          ref={input}
          accept="image/jpeg,image/png,image/webp"
          aria-label={field.label}
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button type="button" disabled={busy} onClick={() => input.current?.click()}>
          {working ? "Uploading…" : src ? "Replace image" : "Choose image"}
        </button>
        {src && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              change("", "");
              setError("");
              setRetry(undefined);
            }}
          >
            Remove
          </button>
        )}
        <small>
          Or drop a JPEG, PNG or WebP here · 4 MiB max{field.fallback && !src ? " · Default photo" : ""}
        </small>
        {error && <p role="alert">{error}</p>}
        {retry && (
          <button type="button" onClick={() => upload(retry)}>
            Retry upload
          </button>
        )}
      </div>
    </div>
  );
}
