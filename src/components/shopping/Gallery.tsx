"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import { viewProduct } from "@/lib/analytics";
import type { Product } from "@/types";
import { ProductImage } from "../ProductOffer";

export function Gallery({ product }: { product: Product }) {
  useEffect(() => { viewProduct(product); }, [product]);
  const images = product.images.length ? product.images : [product.image];
  const multiple = images.length > 1;
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const viewer = useRef<HTMLDialogElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const selected = { ...product, image: images[index] ?? product.image };

  function change(value: number) {
    setIndex((value + images.length) % images.length);
    setZoom(false);
  }
  function keyboard(event: KeyboardEvent) {
    if (!multiple || zoom || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    change(index + (event.key === "ArrowRight" ? 1 : -1));
  }
  function begin(event: TouchEvent) {
    const touch = event.touches[0];
    start.current =
      multiple && !zoom && event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  }
  function end(event: TouchEvent) {
    if (!start.current) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.current.x;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(touch.clientY - start.current.y) * 1.5)
      change(index + (dx < 0 ? 1 : -1));
    start.current = null;
  }
  const arrows = multiple && (
    <>
      <button
        type="button"
        className="photo-prev"
        aria-label="Previous image"
        onClick={() => change(index - 1)}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path d="m12 3-7 7 7 7" />
        </svg>
      </button>
      <button
        type="button"
        className="photo-next"
        aria-label="Next image"
        onClick={() => change(index + 1)}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path d="m8 3 7 7-7 7" />
        </svg>
      </button>
      <span className="photo-index" aria-live="polite">
        {index + 1} / {images.length}
      </span>
    </>
  );
  return (
    <section className="product-gallery" data-product-slug={product.slug} aria-label="Product photos" onKeyDown={keyboard}>
      <div className="gallery-stage" onTouchStart={begin} onTouchEnd={end}>
        <button
          type="button"
          className="expand-photo"
          aria-label={"Enlarge image of " + product.name}
          aria-haspopup="dialog"
          onClick={() => viewer.current?.showModal()}
        >
          <ProductImage
            product={selected}
            key={selected.image.src}
            fill
            loading="eager"
            fetchPriority="high"
            sizes="(max-width: 759px) 100vw, (max-width: 1400px) 47vw, 635px"
            className={
              selected.image.src.startsWith("/images/home/") ? "object-cover" : "object-contain"
            }
          />
          <span>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 6 6M6 10h8m-4-4v8" />
            </svg>
          </span>
        </button>
        {arrows}
      </div>
      {multiple && (
        <div className="photo-thumbs">
          {images.map((image, i) => (
            <button
              key={image.src}
              type="button"
              aria-pressed={i === index}
              aria-label={`Show image ${i + 1} of ${images.length}, ${image.alt}`}
              onClick={() => change(i)}
            >
              <ProductImage
                product={{ ...product, image }}
                sizes="80px"
                fill
                className="object-contain"
              />
            </button>
          ))}
        </div>
      )}
      <dialog
        ref={viewer}
        className="photo-viewer"
        aria-label={product.name + " gallery"}
        onClose={() => setZoom(false)}
      >
        <div className="viewer-tools">
          <button type="button" onClick={() => setZoom(!zoom)} aria-pressed={zoom}>
            {zoom ? "Zoom out" : "Zoom in"}
          </button>
          <button type="button" aria-label="Close gallery" onClick={() => viewer.current?.close()}>
            Close ×
          </button>
        </div>
        <div className="viewer-scroll" onTouchStart={begin} onTouchEnd={end}>
          <button
            type="button"
            data-zoom={zoom}
            aria-label={zoom ? "Reduce image" : "Magnify image"}
            onClick={() => setZoom(!zoom)}
          >
            <ProductImage
              key={selected.image.src}
              product={selected}
              fill
              sizes="100vw"
              className="object-contain"
            />
          </button>
        </div>
        {arrows}
      </dialog>
    </section>
  );
}
