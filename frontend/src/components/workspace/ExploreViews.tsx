"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { CelestialDoodle, CelestialScene } from "@/components/CelestialScene";
import { CelestialImage } from "@/components/CelestialImage";
import { LocationPicker, type LocationValue } from "@/components/LocationPicker";
import { SpaceIcon } from "@/components/SpaceIcon";
import { formatDate, useRemote, type Discovery, type Highlight, type Knowledge, type NasaImage } from "@/lib/workspace";
import { ActionLink, DiscoveryCard, Heading, Loading, Notice } from "./Shared";
import { LearningDashboard } from "./SpaceUpdates";
import { WorkspaceStats } from "./WorkspaceStats";

export function Overview() {
  const { user } = useAuth();
  const highlight = useRemote<Highlight>("/api/space/highlight");
  const discoveries = useRemote<Discovery[]>("/api/discoveries");
  const h = highlight.data;
  return <><div className="welcome-banner"><div><Heading eyebrow="Personal workspace" title={`Welcome, ${user?.display_name ?? "explorer"}`}>Your space for observing, learning and collecting discoveries.</Heading>
    <Link className="primary-button" href="/dashboard/explore">Explore the atlas <SpaceIcon name="arrow" size={17}/></Link></div>
    <CelestialScene compact/></div>
    <WorkspaceStats discoveries={discoveries.data} loading={discoveries.loading} error={discoveries.error}/>
    <div className="highlight-card">
      <div className="highlight-copy"><span className="eyebrow"><SpaceIcon name="spark" size={16}/> {h?.kind === "archive" ? "NASA archive feature" : "NASA Astronomy Picture of the Day"}</span>
        <h2>{h?.title ?? "Explore today’s sky"}</h2>
        <p>{h ? `${h.date} · ${h.credit}` : "Discover imagery and stories from NASA’s daily astronomy feature."}</p>
        <Link className="primary-button" href="/dashboard/explore">Explore space <SpaceIcon name="arrow" size={17}/></Link>
        {h && <a className="text-button" href={h.source} target="_blank" rel="noreferrer">View NASA source ↗</a>}
        {h && <details className="highlight-description"><summary>Image description</summary><p>{h.description}</p></details>}
        {highlight.error && <button className="text-button" onClick={highlight.reload}>Retry NASA highlight</button>}
      </div>
      <div className="highlight-visual">{h?.media_type === "image" && h.url ? <img src={h.url} alt={h.title}/> : <CelestialScene compact/>}</div>
    </div>
    <div className="section-title"><h2>Start exploring</h2><span>Workspace tools</span></div>
    <div className="action-grid">
      <ActionLink href="/dashboard/upload" icon="upload" title="Analyse an image">Upload a sky image for a visual description.</ActionLink>
      <ActionLink href="/dashboard/assistant" icon="assistant" title="Space assistant">Ask questions using your research and the knowledge library.</ActionLink>
      <ActionLink href="/dashboard/knowledge" icon="knowledge" title="Knowledge library">Read concise astronomy guides with sources.</ActionLink>
    </div>
    <div className="section-title"><h2>Recent discoveries</h2><Link href="/dashboard/discoveries">View all →</Link></div>
    {discoveries.loading ? <Loading/> : discoveries.error ? <Notice error={discoveries.error} retry={discoveries.reload}/> :
      discoveries.data?.length ? <div className="card-grid">{discoveries.data.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 3).map(d => <DiscoveryCard key={d.id} item={d}/>)}</div> :
      <div className="empty-state">Your discoveries will appear here after you upload an image. <Link href="/dashboard/upload">Upload an image →</Link></div>}
    <div className="section-title" id="saved-discoveries"><h2>Saved discoveries</h2><Link href="/dashboard/discoveries">Open journal →</Link></div>
    {discoveries.loading ? <Loading/> : discoveries.error ? <Notice error={discoveries.error} retry={discoveries.reload}/> :
      discoveries.data?.some(d => d.saved) ? <div className="card-grid">{discoveries.data.filter(d => d.saved).slice(0, 3)
        .map(d => <DiscoveryCard key={d.id} item={d}/>)}</div> :
        <div className="empty-state">Bookmark a discovery in your journal to see it here.</div>}
    <LearningDashboard/>
  </>;
}

export function Explore() {
  const [input, setInput] = useState("galaxies");
  const [query, setQuery] = useState("galaxies");
  const result = useRemote<NasaImage[]>(`/api/space/search?q=${encodeURIComponent(query)}`);
  function submit(e: FormEvent) { e.preventDefault(); if (input.trim().length >= 2) setQuery(input.trim()); }
  return <><Heading eyebrow="NASA archive" title="Explore Space">Search NASA’s image library for objects, missions and observations.</Heading>
    <form className="inline-form" onSubmit={submit}><input aria-label="NASA image search" value={input} onChange={e => setInput(e.target.value)} minLength={2} maxLength={100} required placeholder="Search the NASA archive"/>
      <button className="primary-button">Search NASA</button></form>
    {result.loading ? <Loading/> : result.error ? <Notice error={result.error} retry={result.reload}/> :
      <div className="card-grid">{result.data?.map(item => <article className="discovery-card" key={item.id}>
        <div className="discovery-image"><CelestialImage src={item.thumbnail} alt={item.title} kind="galaxy"/></div>
        <div className="card-body"><h3>{item.title}</h3><p>{item.description.slice(0, 160)}{item.description.length > 160 ? "…" : ""}</p>
          <small>{item.credit}</small><a className="text-button" href={item.source} target="_blank" rel="noreferrer">NASA record ↗</a></div>
      </article>)}</div>}
    {!result.loading && !result.error && !result.data?.length && <div className="empty-state">No images found. Try another search.</div>}
  </>;
}

export function AnalysisUpload() {
  const { request } = useAuth();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [location, setLocation] = useState<LocationValue>({ latitude: null, longitude: null, place: "", city: "", location_source: null });
  const [preview, setPreview] = useState("");
  const [useAi, setUseAi] = useState(false);
  const config = useRemote<{ vision_configured: boolean; storage: string }>("/api/explorer/config");
  useEffect(() => { if (config.data) setUseAi(config.data.vision_configured); }, [config.data]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function choose(f: File | null) {
    if (f && (!["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 8 * 1024 * 1024)) {
      setError("Choose a JPEG, PNG or WebP image up to 8 MB."); return;
    }
    setError(""); setLocation({ latitude: null, longitude: null, place: "", city: "", location_source: null }); setFile(f);
  }
  useEffect(() => {
    if (!file) return;
    let active = true;
    const body = new FormData(); body.set("file", file);
    void request<import("@/lib/workspace").ImageMetadata>("/api/discoveries/metadata", { method: "POST", body })
      .then(m => { if (active && m.latitude != null && m.longitude != null) setLocation(v =>
        v.location_source ? v : { ...v, latitude: m.latitude, longitude: m.longitude, location_source: "exif" }); })
      .catch(() => { /* Location can still be entered manually. */ });
    return () => { active = false; };
  }, [file, request]);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (!file) return;
    setBusy(true); setError("");
    const body = new FormData(); body.set("file", file); body.set("use_ai", String(useAi)); body.set("location", JSON.stringify(location));
    try { const d = await request<Discovery>("/api/discoveries", { method: "POST", body }); router.push(`/dashboard/discoveries/${d.id}`); }
    catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); }
    finally { setBusy(false); }
  }
  return <><Heading eyebrow="Image laboratory" title="Upload & Analyse">Describe a sky image and keep the result in your private workspace.</Heading>
    <form className="panel stack upload-panel" onSubmit={submit}>
      <label className="drop-zone" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); choose(e.dataTransfer.files[0] ?? null); }}>
        {preview ? <img src={preview} alt="Selected image preview"/> : <><CelestialDoodle kind="planet"/><strong>Choose an image or drop it here</strong><small>JPEG, PNG or WebP · up to 8 MB</small></>}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => choose(e.target.files?.[0] ?? null)}/>
      </label>
      <LocationPicker value={location} onChange={setLocation}/>
      <label>Place<input value={location.place} maxLength={120} onChange={e => setLocation(v => ({ ...v, place: e.target.value }))}/></label>
      <label>City<input value={location.city} maxLength={100} onChange={e => setLocation(v => ({ ...v, city: e.target.value }))}/></label>
      <div className="form-grid">
        <label>Latitude<input type="number" step="any" min="-90" max="90" value={location.latitude ?? ""}
          onChange={e => setLocation(v => ({ ...v, latitude: e.target.value === "" ? null : Number(e.target.value), location_source: "manual" }))}/></label>
        <label>Longitude<input type="number" step="any" min="-180" max="180" value={location.longitude ?? ""}
          onChange={e => setLocation(v => ({ ...v, longitude: e.target.value === "" ? null : Number(e.target.value), location_source: "manual" }))}/></label>
      </div>
      <label className="check-label"><input type="checkbox" checked={useAi} disabled={!config.data?.vision_configured} onChange={e => setUseAi(e.target.checked)}/> Use AI vision analysis</label>
      <p className="muted">Local analysis describes image properties. AI vision sends the image to the configured Groq service for a tentative interpretation. Neither verifies an object’s identity.</p>
      {config.error && <Notice error={config.error} retry={config.reload}/>}
      {error && <Notice error={error}/>}
      <button className="primary-button" disabled={!file || busy}>{busy ? "Analysing…" : "Analyse image"}</button>
    </form></>;
}

export function Discoveries() {
  const [saved, setSaved] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const params = new URLSearchParams();
  if (saved) params.set("saved", "true");
  if (query) params.set("q", query);
  if (category) params.set("category", category);
  const result = useRemote<Discovery[]>(`/api/discoveries?${params.toString()}`);
  return <><Heading eyebrow="Personal collection" title="My Discoveries">Review your private image analyses and saved observations.</Heading>
    <div className="button-row"><button className={!saved ? "primary-button" : "secondary-button"} onClick={() => setSaved(false)}>All</button>
      <button className={saved ? "primary-button" : "secondary-button"} onClick={() => setSaved(true)}>Saved</button>
      <Link className="text-button" href="/dashboard/upload">Upload an image →</Link></div>
    <form className="inline-form" onSubmit={e => { e.preventDefault(); setQuery(search.trim()); }}>
      <input aria-label="Search discoveries" value={search} maxLength={100} onChange={e => setSearch(e.target.value)} placeholder="Search descriptions"/>
      <select className="filter-select" aria-label="Filter by category" value={category} onChange={e => setCategory(e.target.value)}>
        <option value="">All categories</option>{["Galaxies", "Nebulae", "Stars", "Planets", "Black Holes", "Supernovae", "Exoplanets", "Constellations", "Solar System", "Deep Space", "Unclassified"].map(c => <option key={c}>{c}</option>)}
      </select><button className="primary-button">Search</button>
    </form>
    {result.loading ? <Loading/> : result.error ? <Notice error={result.error} retry={result.reload}/> :
      result.data?.length ? <div className="card-grid">{result.data.map(d => <DiscoveryCard key={d.id} item={d}/>)}</div> :
      <div className="empty-state">No discoveries here yet. <Link href="/dashboard/upload">Upload an image →</Link></div>}</>;
}

export function KnowledgeLibrary({ initialQuery }: { initialQuery: string }) {
  const [input, setInput] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState("");
  useEffect(() => { setInput(initialQuery); setQuery(initialQuery); }, [initialQuery]);
  const result = useRemote<Knowledge[]>(`/api/space/library?q=${encodeURIComponent(query)}`);
  return <><Heading eyebrow="Astronomy reference" title="Knowledge Library">Explore curated astronomy summaries and their NASA references.</Heading>
    <form className="inline-form" onSubmit={e => { e.preventDefault(); setQuery(input.trim()); }}>
      <input aria-label="Search knowledge" value={input} maxLength={100} onChange={e => setInput(e.target.value)} placeholder="Search topics"/>
      <select className="filter-select" aria-label="Filter topics" value={category} onChange={e => setCategory(e.target.value)}>
        <option value="">All categories</option>{["Galaxies", "Nebulae", "Stars", "Planets", "Black Holes", "Supernovae", "Exoplanets", "Constellations", "Solar System", "Deep Space"].map(c => <option key={c}>{c}</option>)}
      </select><button className="primary-button">Search</button></form>
    {result.loading ? <Loading/> : result.error ? <Notice error={result.error} retry={result.reload}/> :
      <div className="knowledge-grid">{result.data?.filter(item => !category || item.category === category).map(item => <article className="panel stack" key={item.slug}>
        {item.image && <a href={item.image_source ?? item.source} target="_blank" rel="noreferrer"><img className="knowledge-image" src={item.image} alt={`NASA illustration for ${item.category}`} loading="lazy"/><small className="muted">{item.image_credit}</small></a>}
        <span className="pill">{item.category}</span><h2>{item.title}</h2><p>{item.text}</p>
        <a className="text-button" href={item.source} target="_blank" rel="noreferrer">NASA reference ↗</a>
      </article>)}</div>}
    {!result.loading && !result.error && !result.data?.length && <div className="empty-state">No matching topics. Try a broader term.</div>}
  </>;
}
