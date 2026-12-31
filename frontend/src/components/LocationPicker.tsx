"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { geocode, type PlaceResult } from "@/lib/geocoding";

const LocationMap = dynamic(() => import("./LocationMap"), { ssr: false, loading: () => <p>Loading map…</p> });
export type LocationValue = {
  latitude: number | null; longitude: number | null; place: string; city: string;
  location_source: "exif" | "gps" | "map" | "search" | "manual" | null;
};

export function LocationPicker({ value, onChange }: { value: LocationValue; onChange: (v: LocationValue) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [message, setMessage] = useState("");
  const [searching, setSearching] = useState(false);
  const reverse = useRef<AbortController | null>(null);
  const changeRef = useRef(onChange);
  useEffect(() => { changeRef.current = onChange; }, [onChange]);
  useEffect(() => {
    if (query.trim().length < 3) { setResults([]); setSearching(false); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearching(true);
      geocode(new URLSearchParams({ q: query.trim(), limit: "5" }), false, controller.signal)
        .then(setResults).catch(() => { if (!controller.signal.aborted) setMessage("Place search is unavailable. You can still select a point on the map."); })
        .finally(() => { if (!controller.signal.aborted) setSearching(false); });
    }, 700);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);
  useEffect(() => () => reverse.current?.abort(), []);
  useEffect(() => {
    if (value.location_source !== "exif" || value.latitude == null || value.longitude == null || value.place || value.city) return;
    const controller = new AbortController();
    const latitude = value.latitude, longitude = value.longitude;
    geocode(new URLSearchParams({ lat: String(latitude), lon: String(longitude) }), true, controller.signal)
      .then(places => {
        if (!controller.signal.aborted && places[0]) changeRef.current({
          latitude, longitude, location_source: "exif", place: places[0].place, city: places[0].city
        });
      }).catch(() => { /* EXIF coordinates remain usable without a place lookup. */ });
    return () => controller.abort();
  }, [value.location_source, value.latitude, value.longitude, value.place, value.city]);

  function selectPlace(p: PlaceResult) {
    reverse.current?.abort(); setQuery(""); setResults([]); setMessage("");
    changeRef.current({ ...p, location_source: "search" });
  }
  function pick(latitude: number, longitude: number, source: "map" | "gps") {
    longitude = ((longitude + 180) % 360 + 360) % 360 - 180;
    latitude = Math.max(-90, Math.min(90, latitude));
    reverse.current?.abort();
    const controller = new AbortController(); reverse.current = controller;
    const selected: LocationValue = { latitude: +latitude.toFixed(6), longitude: +longitude.toFixed(6),
      place: "", city: "", location_source: source };
    changeRef.current(selected); setMessage("Looking up the selected place…");
    geocode(new URLSearchParams({ lat: String(latitude), lon: String(longitude) }), true, controller.signal)
      .then(places => {
        if (controller.signal.aborted) return;
        if (places[0]) changeRef.current({ ...selected, place: places[0].place, city: places[0].city });
        setMessage(places[0] ? "Location selected." : "Coordinates selected. Enter a place name if desired.");
      }).catch(() => { if (!controller.signal.aborted) setMessage("Coordinates selected. Place lookup is unavailable; enter a place name manually."); });
  }
  function currentLocation() {
    if (!navigator.geolocation) { setMessage("This browser does not support location."); return; }
    setMessage("Waiting for location permission…");
    navigator.geolocation.getCurrentPosition(p => pick(p.coords.latitude, p.coords.longitude, "gps"),
      () => setMessage("Location permission was denied or your location could not be obtained."),
      { timeout: 12000, maximumAge: 60000 });
  }
  return <section className="location-picker stack">
    <h3>Observation location</h3>
    <label>Search for a place<input value={query} placeholder="City, observatory or landmark"
      onChange={e => { setQuery(e.target.value); setResults([]); setMessage(""); }}/></label>
    {searching && <small role="status">Searching places…</small>}
    {!!results.length && <div className="place-results">{results.map((p, i) =>
      <button type="button" key={i} onClick={() => selectPlace(p)}>{p.place || `${p.latitude}, ${p.longitude}`}</button>)}</div>}
    <button type="button" className="secondary-button" onClick={currentLocation}>Use my current location</button>
    <LocationMap latitude={value.latitude} longitude={value.longitude} onPick={(lat, lon) => pick(lat, lon, "map")}/>
    <small className="muted">Click the map or drag the marker to adjust it. Place lookups send search terms or selected coordinates to the configured geocoder. Map tiles © OpenStreetMap contributors, geocoding by <a href="https://github.com/komoot/photon" target="_blank" rel="noreferrer">Photon</a>.</small>
    {value.latitude == null && value.longitude == null && <small className="muted">No location selected yet.</small>}
    {message && <p role="status" className="muted">{message}</p>}
  </section>;
}

export function LocationSummary({ value }: { value: Partial<LocationValue> }) {
  const hasCoordinates = value.latitude != null && value.longitude != null;
  if (!hasCoordinates && !value.place && !value.city) return null;
  return <section className="location-summary stack">
    <h3>Observation location</h3>
    {(value.place || value.city) && <p>{[value.place, value.city].filter(Boolean).join(" · ")}</p>}
    {hasCoordinates && <>
      <p>{value.latitude!.toFixed(5)}, {value.longitude!.toFixed(5)}{value.location_source ? ` · ${value.location_source}` : ""}</p>
      <LocationMap latitude={value.latitude!} longitude={value.longitude!}/>
    </>}
  </section>;
}
