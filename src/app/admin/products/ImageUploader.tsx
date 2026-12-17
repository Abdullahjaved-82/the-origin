"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { AdminProduct } from "../api";

interface Entry {
  key: string;
  id?: string;
  url: string;
  alt: string;
  file?: File;
  progress: number;
  error?: string;
}

const control = "min-h-9 px-2 text-xs text-brand-primary hover:bg-canvas-subtle disabled:opacity-30 focus-visible:outline-brand-accent";

export function ImageUploader({ product, name, locked, onBlocked }: {
  product?: AdminProduct; name: string; locked: boolean; onBlocked: (value: boolean) => void;
}) {
  const [images, setImages] = useState<Entry[]>(() =>
    (product?.gallery?.images ?? []).map(i => ({ ...i, key: i.id, progress: 100 })));
  const [changed, setChanged] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const requests = useRef(new Map<string, XMLHttpRequest>());
  const previews = useRef(new Map<string, string>());
  const blocked = images.some(image => !image.id);
  const [legacy, setLegacy] = useState(!images.length && product?.imageUrl?.startsWith("https://res.cloudinary.com/")
    ? product.imageUrl : null);

  useEffect(() => { onBlocked(blocked); }, [blocked, onBlocked]);
  useEffect(() => {
    const active = requests.current;
    const urls = previews.current;
    return () => {
      active.forEach(request => request.abort());
      urls.forEach(url => URL.revokeObjectURL(url));
    };
  }, []);

  function patch(key: string, fields: Partial<Entry>) {
    setImages(rows => rows.map(row => row.key === key ? { ...row, ...fields } : row));
  }

  function upload(entry: Entry) {
    if (!entry.file) return;
    const { key } = entry;
    const xhr = new XMLHttpRequest();
    requests.current.set(key, xhr);
    patch(key, { progress: 0, error: undefined });
    xhr.open("POST", "/admin/images");
    xhr.setRequestHeader("X-Origin-Upload", "1");
    xhr.timeout = 48000;
    xhr.responseType = "json";
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) patch(key, { progress: Math.round(e.loaded / e.total * 95) });
    };
    xhr.onloadend = () => {
      if (requests.current.get(key) !== xhr) return;
      requests.current.delete(key);
      if (xhr.status === 201 && xhr.response?.id) {
        patch(key, { id: xhr.response.id, progress: 100 });
      } else {
        patch(key, { error: xhr.response?.error?.message || "Upload failed. Try again." });
      }
    };
    xhr.send(entry.file);
  }

  function add(files: FileList) {
    if (locked || !files.length) return;
    if (images.length + files.length > 8) return setNotice("Choose up to eight images per product.");
    const accepted: Entry[] = [];
    let skipped = false;
    for (const file of Array.from(files)) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 4194304) {
        skipped = true;
        continue;
      }
      const key = crypto.randomUUID();
      const url = URL.createObjectURL(file);
      previews.current.set(key, url);
      accepted.push({ key, file, url, progress: 0, alt: "" });
    }
    setNotice(skipped ? "Some files were skipped. Choose JPEG, PNG or WebP up to 4 MiB each." : "");
    if (!accepted.length) return;
    setChanged(true);
    setImages(rows => [...rows, ...accepted]);
    accepted.forEach(upload);
  }

  function remove(entry: Entry) {
    const xhr = requests.current.get(entry.key);
    requests.current.delete(entry.key);
    xhr?.abort();
    const preview = previews.current.get(entry.key);
    if (preview) URL.revokeObjectURL(preview);
    previews.current.delete(entry.key);
    setImages(rows => rows.filter(i => i.key !== entry.key));
    setChanged(true);
  }

  function move(from: number, to: number) {
    const sorted = [...images];
    sorted.splice(to, 0, ...sorted.splice(from, 1));
    setImages(sorted);
    setChanged(true);
  }

  return (
    <section aria-label="Product images" className="sm:col-span-2 space-y-4 border-y border-border-subtle py-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-serif text-brand-primary">Product images</h2>
        <span className="text-xs tracking-widest text-text-muted">{images.length} / 8</span>
      </div>
      {changed && !(legacy && !images.length) && (
        <input type="hidden" name="gallery" value={JSON.stringify({
          revision: product?.gallery?.revision ?? "",
          images: images.map(({ id, alt }) => ({ id, alt })),
        })} />
      )}
      <input type="file" ref={picker} multiple hidden accept="image/jpeg,image/png,image/webp"
        onChange={e => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
      <button type="button" disabled={locked || images.length >= 8}
        onClick={() => picker.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); add(e.dataTransfer.files); }}
        className={`w-full rounded-xl border border-dashed px-4 py-7 text-center transition-colors text-brand-primary disabled:opacity-50 ${dragging ? "bg-brand-accent/20 border-brand-primary" : "bg-surface-tint border-brand-accent hover:bg-brand-accent/10"}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto mb-3 size-7" stroke="currentColor" fill="none" strokeWidth="1.4">
          <path d="M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6" />
        </svg>
        <span className="block font-serif text-lg">Drop images here or <span className="underline underline-offset-4">browse files</span></span>
        <span className="mt-2 block text-xs text-text-secondary">JPEG, PNG or WebP · 4 MiB per file · 24 MP</span>
      </button>
      {notice && <p role="alert" className="text-sm text-red-800">{notice}</p>}
      {legacy && !images.length && (
        <div className="flex items-center gap-3 text-sm">
          <Image src={legacy} alt="Current primary" width={64} height={64} className="object-contain" />
          Current cover · New uploads replace it on save.
          <button type="button" disabled={locked} className={control} onClick={() => { setLegacy(null); setChanged(true); }}>Remove</button>
        </div>
      )}
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((image, index) => (
          <li key={image.key} className="overflow-hidden rounded-xl border border-border-subtle bg-surface">
            <div className="relative aspect-[4/3] bg-canvas-subtle">
              <Image src={image.url} alt={image.alt || name || "Product preview"} fill sizes="300px" unoptimized={!!image.file} className="object-contain p-3" />
              <span className="absolute left-2 top-2 bg-brand-primary px-2 py-1 text-[10px] uppercase tracking-widest text-canvas">
                {index ? index + 1 : "Primary"}
              </span>
            </div>
            <div className="p-3">
              {image.error ? <div role="alert" className="text-xs text-red-800">{image.error}
                <button type="button" className={control} onClick={() => upload(image)}>Retry</button>
              </div> : !image.id && <div className="text-xs text-text-secondary">
                <progress aria-label="Image upload" value={image.progress} max="100" className="w-full accent-[var(--brand-primary)]" />
                {image.progress >= 95 ? "Processing…" : `Uploading ${image.progress}%`}
              </div>}
              <label className="block text-xs text-text-secondary">Alt text
                <input disabled={locked} maxLength={200} value={image.alt} placeholder={name || "Product name"}
                  onChange={e => { patch(image.key, { alt: e.target.value }); setChanged(true); }}
                  className="mt-1 w-full border border-border bg-canvas p-2 text-sm" />
              </label>
              <div className="mt-2 flex flex-wrap items-center justify-between">
                <button type="button" className={control} disabled={locked || !index} aria-label={`Move image ${index + 1} earlier`} onClick={() => move(index, index-1)}>←</button>
                <button type="button" className={control} disabled={locked || index === images.length-1} aria-label={`Move image ${index + 1} later`} onClick={() => move(index, index+1)}>→</button>
                {index > 0 && <button type="button" disabled={locked} className={control} onClick={() => move(index, 0)}>Make primary</button>}
                <button type="button" disabled={locked} className={control} onClick={() => remove(image)}>Remove</button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <p role="status" className="text-xs text-text-secondary">
        {blocked ? "Finish uploading or remove failed files before saving." : "The first image is the cover. Save the product to apply changes. Unsaved uploads expire in 24 hours."}
      </p>
    </section>
  );
}
