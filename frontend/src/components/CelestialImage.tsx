"use client";

import { useState } from "react";
import { CelestialDoodle } from "@/components/CelestialScene";

export function CelestialImage({ src, alt, kind = "planet" }: {
  src: string; alt: string; kind?: "planet" | "galaxy" | "hole" | "sparkle" | "moon";
}) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  if (!src || failedSource === src) return <span className="celestial-image-fallback" role="img" aria-label={`Illustration for ${alt}`}>
    <CelestialDoodle kind={kind}/>
  </span>;
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailedSource(src)}/>;
}
