"use client";

import { useCallback, useEffect, useState } from "react";
import { identityRequest } from "@/lib/identity";

export type Analysis = { category: string; visual_description: string; explanation: string; uncertainty: string; method: "vision_model" | "local_pixel_analysis"; possible_identification?: { name: string; source: string; note: string } | null };
export type LocationFields = { latitude: number | null; longitude: number | null; place: string; city: string; location_source?: "exif" | "gps" | "map" | "search" | "manual" | null };
export type MemoryFields = LocationFields & { title: string; date: string | null; time: string | null; place: string; city: string; latitude: number | null; longitude: number | null; description: string; notes: string; tags: string[]; mood: string; occasion: string };
export type ImageMetadata = { width: number; height: number; format: string; capture_date: string | null; capture_time: string | null; latitude: number | null; longitude: number | null };
export type Discovery = { id: string; analysis: Analysis | null; saved: boolean; created_at: string; kind: "analysis" | "memory"; memory: MemoryFields | null; metadata: ImageMetadata | null; location?: LocationFields | null };
export type Citation = { id: string; title: string; page: number | null; url: string | null; excerpt: string };
export type Answer = { conversation_id: string; answer: string; citations: Citation[]; mode: "groq" | "local_retrieval" };
export type Knowledge = { slug: string; category: string; title: string; text: string; source: string; creator: string; image?: string; image_credit?: string; image_source?: string };
export type Highlight = { title: string; date: string; description: string; url: string | null; thumbnail: string | null; media_type: string; credit: string; source: string; kind: "apod" | "archive" };
export type NasaImage = { id: string; title: string; description: string; thumbnail: string; credit: string; source: string };
export type ResearchDocument = { id: string; title: string; created_at: string; chunk_count: number };
export type Conversation = { id: string; title: string; updated_at: string };
export type Message = { role: "user" | "assistant"; text: string; citations: Citation[]; mode: Answer["mode"] | null };

export function useRemote<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(path));
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(v => v + 1), []);
  useEffect(() => {
    let active = true;
    setData(null); setError(""); setLoading(Boolean(path));
    if (path) identityRequest<T>(path).then(value => { if (active) setData(value); })
      .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : "Request failed."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path, revision]);
  return { data, error, loading, reload };
}

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
