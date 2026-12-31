"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { LocationPicker, LocationSummary } from "@/components/LocationPicker";
import { CelestialDoodle } from "@/components/CelestialScene";
import { CelestialImage } from "@/components/CelestialImage";
import { apiBase } from "@/lib/api";
import { formatDate, useRemote, type Discovery, type ImageMetadata, type MemoryFields } from "@/lib/workspace";
import { AnalysisUpload } from "./ExploreViews";
import { DiscoveryDetail } from "./DiscoveryDetail";
import { Heading, Loading, Notice } from "./Shared";

const empty: MemoryFields = { title: "", date: null, time: null, place: "", city: "", latitude: null,
  longitude: null, description: "", notes: "", tags: [], mood: "", occasion: "" };

export function UploadModes() {
  const [mode, setMode] = useState<"memory" | "analysis">("memory");
  return <><div className="button-row mode-switch">
    <button className={mode === "memory" ? "primary-button" : "secondary-button"} onClick={() => setMode("memory")}>My Sky Memory</button>
    <button className={mode === "analysis" ? "primary-button" : "secondary-button"} onClick={() => setMode("analysis")}>AI Image Analysis</button>
  </div>{mode === "memory" ? <><Heading eyebrow="Personal journal" title="Create a sky memory">Keep a moment from the night sky without running AI analysis.</Heading>
    <MemoryForm/></> : <AnalysisUpload/>}</>;
}

function MemoryForm({ existing, id, onDone }: { existing?: MemoryFields; id?: string; onDone?: () => void }) {
  const { request } = useAuth();
  const router = useRouter();
  const [fields, setFields] = useState<MemoryFields>(existing ?? empty);
  const [tags, setTags] = useState(existing?.tags.join(", ") ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [metadata, setMetadata] = useState<ImageMetadata | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function change<K extends keyof MemoryFields>(key: K, value: MemoryFields[K]) { setFields(f => ({ ...f, [key]: value })); }
  function choose(f: File | null) {
    if (f && (f.size > 8 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(f.type))) {
      setError("Choose a JPEG, PNG or WebP image up to 8 MB."); setFile(null); return;
    }
    setError(""); setFile(f);
  }
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    let active = true;
    const body = new FormData(); body.set("file", file);
    request<ImageMetadata>("/api/discoveries/metadata", { method: "POST", body }).then(m => {
      if (!active) return;
      setMetadata(m); setFields(f => ({ ...f, date: f.date || m.capture_date, time: f.time || m.capture_time,
        latitude: f.latitude ?? m.latitude, longitude: f.longitude ?? m.longitude,
        location_source: f.location_source ?? (m.latitude != null && m.longitude != null ? "exif" : null) }));
    }).catch(() => { /* manual entry remains available */ });
    return () => { active = false; URL.revokeObjectURL(url); };
  }, [file, request]);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    const values = { ...fields, title: fields.title.trim(), tags: tags.split(",").map(t => t.trim()).filter(Boolean).slice(0, 20) };
    try {
      if (id) { await request(`/api/memories/${id}`, { method: "PATCH", body: JSON.stringify(values) }); onDone?.(); }
      else {
        if (!file) throw new Error("Choose a photograph first.");
        const body = new FormData(); body.set("file", file); body.set("fields", JSON.stringify(values));
        const result = await request<Discovery>("/api/memories", { method: "POST", body });
        router.push(`/dashboard/discoveries/${result.id}`);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save memory."); }
    finally { setBusy(false); }
  }
  return <form className="panel stack memory-form" onSubmit={submit}>
    {!id && <label className="drop-zone" onDragOver={e => e.preventDefault()}
      onDrop={e => { e.preventDefault(); choose(e.dataTransfer.files[0] ?? null); }}>
      {!preview && <CelestialDoodle kind="moon"/>}Choose or drop a sky photograph
      <input type="file" accept="image/jpeg,image/png,image/webp" required={!file}
        onChange={e => choose(e.target.files?.[0] ?? null)}/>{preview && <img src={preview} alt="Memory preview"/>}
      <small>JPEG, PNG or WebP · up to 8 MB</small></label>}
    {metadata && <small className="muted">{metadata.width} × {metadata.height} · {metadata.format} · Available camera details are prefilled.</small>}
    <label>Memory title<input required maxLength={120} value={fields.title} onChange={e => change("title", e.target.value)} placeholder="A beautiful evening under the stars"/></label>
    <div className="form-grid">
      <label>Date<input type="date" value={fields.date ?? ""} onChange={e => change("date", e.target.value || null)}/></label>
      <label>Time<input type="time" value={fields.time ?? ""} onChange={e => change("time", e.target.value || null)}/></label>
      <label>Place<input value={fields.place} maxLength={120} onChange={e => change("place", e.target.value)}/></label>
      <label>City<input value={fields.city} maxLength={100} onChange={e => change("city", e.target.value)}/></label>
      <label>Latitude<input type="number" step="any" min="-90" max="90" value={fields.latitude ?? ""} onChange={e => setFields(f => ({ ...f, latitude: e.target.value === "" ? null : Number(e.target.value), location_source: "manual" }))}/></label>
      <label>Longitude<input type="number" step="any" min="-180" max="180" value={fields.longitude ?? ""} onChange={e => setFields(f => ({ ...f, longitude: e.target.value === "" ? null : Number(e.target.value), location_source: "manual" }))}/></label>
      <label>Mood<input value={fields.mood} maxLength={60} onChange={e => change("mood", e.target.value)}/></label>
      <label>Occasion<input value={fields.occasion} maxLength={120} onChange={e => change("occasion", e.target.value)}/></label>
    </div>
    <LocationPicker value={{ ...fields, location_source: fields.location_source ?? null }} onChange={location => setFields(f => ({ ...f, ...location }))}/>
    <label>Description<textarea value={fields.description} maxLength={4000} onChange={e => change("description", e.target.value)}/></label>
    <label>Personal notes<textarea value={fields.notes} maxLength={4000} onChange={e => change("notes", e.target.value)}/></label>
    <label>Tags, separated by commas<input value={tags} onChange={e => setTags(e.target.value)} maxLength={500}/></label>
    {error && <Notice error={error}/>}<button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save memory"}</button>
  </form>;
}

export function Journal() {
  const result = useRemote<Discovery[]>("/api/discoveries");
  const [view, setView] = useState<"grid" | "timeline">("grid");
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState("");
  const [date, setDate] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const filtered = result.data?.filter(d => {
    const text = [d.memory?.title, d.memory?.place, d.memory?.notes, d.memory?.city, d.memory?.description,
      d.memory?.mood, d.memory?.occasion, ...(d.memory?.tags ?? []), d.analysis?.visual_description].join(" ").toLowerCase();
    return text.includes(query.toLowerCase()) && (!place || [d.memory?.place, d.memory?.city].join(" ").toLowerCase().includes(place.toLowerCase())) &&
      (!date || (d.memory?.date ?? d.created_at.slice(0, 10)) >= date) &&
      (!category || (category === "Memories" ? d.kind === "memory" : d.analysis?.category === category));
  }).slice().sort((a, b) => {
    const aDate = a.memory?.date ?? a.created_at;
    const bDate = b.memory?.date ?? b.created_at;
    return sort === "newest" ? bDate.localeCompare(aDate) : aDate.localeCompare(bDate);
  });
  return <><Heading eyebrow="Personal journal" title="My Discoveries">Your sky memories and image analyses, together in one collection.</Heading>
    <div className="button-row mode-switch"><Link className="primary-button" href="/dashboard/upload">Create entry</Link>
      <button className={view === "grid" ? "primary-button" : "secondary-button"} onClick={() => setView("grid")}>Grid</button>
      <button className={view === "timeline" ? "primary-button" : "secondary-button"} onClick={() => setView("timeline")}>Timeline</button></div>
    <div className="filter-row journal-filters"><input aria-label="Search entries" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search entries"/>
      <input aria-label="Filter by location" value={place} onChange={e => setPlace(e.target.value)} placeholder="Location"/>
      <label>From date<input type="date" value={date} onChange={e => setDate(e.target.value)}/></label>
      <select aria-label="Entry category" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>
        {["Memories", "Galaxies", "Nebulae", "Stars", "Planets", "Black Holes", "Unclassified"].map(c => <option key={c}>{c}</option>)}</select>
      <select aria-label="Sort entries" value={sort} onChange={e => setSort(e.target.value as typeof sort)}>
        <option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></div>
    {result.loading ? <Loading/> : result.error ? <Notice error={result.error} retry={result.reload}/> :
      <div className={view === "grid" ? "card-grid" : "journal-timeline"}>{filtered?.map(d =>
        <Link className="discovery-card" key={d.id} href={`/dashboard/discoveries/${d.id}`}>
          <div className="discovery-image"><CelestialImage src={`${apiBase}/api/discoveries/${d.id}/image`} alt="Your sky photograph" kind="moon"/></div>
          <div className="card-body"><span className="pill">{d.kind === "memory" ? "Sky memory" : d.analysis?.category}</span>
            <h3>{d.memory?.title ?? d.analysis?.visual_description.slice(0, 70)}</h3>
            <small>{formatDate(d.memory?.date ?? d.created_at)} {d.memory?.time} · {d.memory?.place}</small>
            {d.memory?.notes && <p>{d.memory.notes.slice(0, 120)}</p>}{d.saved && <span className="pill saved-pill">Bookmarked</span>}
          </div></Link>)}</div>}
    {!result.loading && !result.error && !filtered?.length && <div className="empty-state">No entries match this view.{" "}
      <button className="text-button" onClick={() => { setQuery(""); setPlace(""); setDate(""); setCategory(""); setSort("newest"); }}>Clear filters</button>{" · "}
      <Link href="/dashboard/upload">Create a sky memory →</Link></div>}</>;
}

export function JournalDetail({ id }: { id: string }) {
  const result = useRemote<Discovery>(`/api/discoveries/${id}`);
  const { request } = useAuth();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const d = result.data;
  async function action(remove: boolean) {
    if (!d || (remove && !window.confirm("Delete this memory and photograph?"))) return;
    try {
      await request(remove ? `/api/discoveries/${id}` : `/api/discoveries/${id}/save?saved=${!d.saved}`, { method: remove ? "DELETE" : "PATCH" });
      if (remove) router.push("/dashboard/discoveries"); else result.reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Action failed."); }
  }
  if (result.loading) return <Loading/>;
  if (!d || result.error) return <Notice error={result.error || "Entry not found."} retry={result.reload}/>;
  if (d.kind !== "memory" || !d.memory) return <DiscoveryDetail id={id}/>;
  const m = d.memory;
  return <><Link className="back-link" href="/dashboard/discoveries">← My Discoveries</Link>
    <Heading eyebrow="Sky memory" title={m.title}>{m.date ?? formatDate(d.created_at)} · {m.time} · {m.place} {m.city}</Heading>
    {editing ? <MemoryForm existing={m} id={id} onDone={() => { setEditing(false); result.reload(); }}/> :
      <div className="detail-grid"><div className="panel stack"><img className="detail-image" src={`${apiBase}/api/discoveries/${id}/image`} alt={m.title}/>
        <a className="text-button" href={`${apiBase}/api/discoveries/${id}/original`} target="_blank" rel="noreferrer">Open original image ↗</a></div>
        <article className="panel stack"><h2>Memory</h2><p>{m.description}</p><h2>Personal notes</h2><p>{m.notes}</p>
          <p>{[m.mood, m.occasion, ...m.tags].filter(Boolean).join(" · ")}</p>
          <LocationSummary value={m}/>
          {m.latitude != null && m.longitude != null && <a className="text-button" href={`https://www.openstreetmap.org/?mlat=${m.latitude}&mlon=${m.longitude}#map=12/${m.latitude}/${m.longitude}`} target="_blank" rel="noreferrer">View location on map ↗</a>}
          <div className="button-row"><button className="primary-button" onClick={() => setEditing(true)}>Edit</button>
            <button className="secondary-button" onClick={() => void action(false)}>{d.saved ? "Bookmarked" : "Bookmark"}</button>
            <button className="secondary-button" onClick={() => void action(true)}>Delete</button></div>
          {error && <Notice error={error}/>}</article></div>}</>;
}
