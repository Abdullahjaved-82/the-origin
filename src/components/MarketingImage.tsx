"use client";
import Image, { getImageProps, type ImageProps } from "next/image";
import { useState } from "react";

export function MarketingImage({
  src,
  fallback,
  alt,
  ...props
}: Omit<ImageProps, "src"> & { src: string; fallback?: string }) {
  const [failed, setFailed] = useState("");
  const source = src && src !== failed ? src : fallback;
  return source ? <Image {...props} alt={alt} src={source} onError={() => setFailed(src)} /> : null;
}

export function ArtDirection({
  desktop,
  mobile,
  alt,
  fallback,
  small,
  hero = false,
}: {
  desktop: string;
  mobile: string;
  alt: string;
  fallback: string;
  small?: string;
  hero?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const shared = {
    alt,
    sizes: "100vw",
    ...(hero
      ? { width: 2560, height: 1097, loading: "eager" as const, fetchPriority: "high" as const }
      : { fill: true }),
  };
  const large = (!failed && desktop) || fallback;
  const narrow = (!failed && mobile) || small || large;
  const { props } = getImageProps({ ...shared, src: large });
  const source = getImageProps({ alt, sizes: "100vw", src: narrow, width: 1280, height: 1602 });
  return (
    <picture>
      <source
        media="(max-width: 699px)"
        srcSet={source.props.srcSet ?? source.props.src}
        sizes="100vw"
      />
      <img {...props} alt={alt} onError={() => setFailed(true)} />
    </picture>
  );
}
