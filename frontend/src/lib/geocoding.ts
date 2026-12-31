export type PlaceResult = { latitude: number; longitude: number; place: string; city: string };
type Feature = { geometry?: { coordinates?: number[] }; properties?: Record<string, string> };
const base = (process.env.NEXT_PUBLIC_PHOTON_URL || "https://photon.komoot.io").replace(/\/$/, "");
const cache = new Map<string, PlaceResult[]>();
let lastStart = 0;

export function parsePlaces(data: { features?: Feature[] }): PlaceResult[] {
  return (data.features ?? []).flatMap(f => {
    const [longitude, latitude] = f.geometry?.coordinates ?? [];
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return [];
    const p = f.properties ?? {};
    const city = p.city || p.town || p.village || p.municipality || "";
    const place = [...new Set([p.name, p.street, city, p.state, p.country].filter(Boolean))].join(", ");
    return [{ latitude, longitude, place: place.slice(0, 120), city: city.slice(0, 100) }];
  });
}

export async function geocode(params: URLSearchParams, reverse: boolean, signal: AbortSignal): Promise<PlaceResult[]> {
  if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  const url = `${base}/${reverse ? "reverse" : "api"}?${params}`;
  const cached = cache.get(url);
  if (cached) return cached;
  // Limit requests per browser instance and cancel work when the input changes.
  const wait = Math.max(0, lastStart + 1100 - Date.now());
  lastStart = Date.now() + wait;
  if (wait) await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, wait);
    signal.addEventListener("abort", () => { window.clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
  });
  if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Location lookup is temporarily unavailable.");
  const result = parsePlaces(await response.json());
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  cache.set(url, result);
  return result;
}
