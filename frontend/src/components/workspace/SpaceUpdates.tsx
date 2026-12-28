"use client";

import Link from "next/link";
import { useState } from "react";
import { CelestialImage } from "@/components/CelestialImage";
import { useAuth } from "@/components/AuthProvider";
import { useRemote } from "@/lib/workspace";
import type { Feed, Progress, Theory, Update } from "@/lib/theories";
import type { ObjectGuide } from "@/lib/library";
import { Heading, Loading, Notice } from "./Shared";

const categories = ["Cosmology", "Black Holes", "Planetary Science", "Observations", "Stars", "Astrophysics"];
export function SpaceUpdates() {
  const feed = useRemote<Feed>("/api/space-updates");
  const saved = useRemote<Update[]>("/api/space-updates/bookmarks");
  const { request } = useAuth();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [source, setSource] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [onlySaved, setOnlySaved] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const savedIds = new Set(saved.data?.map(i => i.id));
  const items = (onlySaved ? saved.data : feed.data?.items)?.filter(i =>
    (!category || i.category === category) && (!source || i.source === source) &&
    `${i.title} ${i.summary}`.toLowerCase().includes(query.trim().toLowerCase()))
    .slice().sort((a, b) => sort === "newest" ? (b.published ?? "").localeCompare(a.published ?? "") :
      (a.published ?? "").localeCompare(b.published ?? ""));
  async function bookmark(i: Update) {
    setBusy(i.id); setError("");
    try {
      if (savedIds.has(i.id)) await request(`/api/space-updates/bookmarks/${i.id}`, { method: "DELETE" });
      else await request("/api/space-updates/bookmarks", { method: "POST", body: JSON.stringify({ source: i.source, id: i.id }) });
      saved.reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Bookmark failed."); }
    finally { setBusy(""); }
  }
  return <><Heading eyebrow="Live research desk" title="Space Updates">Browse original reporting and research metadata from public astronomy sources.</Heading>
    <div className="button-row"><button className={!onlySaved ? "primary-button" : "secondary-button"} onClick={() => setOnlySaved(false)}>Live feed</button>
      <button className={onlySaved ? "primary-button" : "secondary-button"} onClick={() => setOnlySaved(true)}>Bookmarks</button>
      <button className="secondary-button" onClick={() => { feed.reload(); saved.reload(); }}>Refresh</button></div>
    <div className="filter-row"><input aria-label="Search updates" placeholder="Search current updates" value={query} onChange={e => setQuery(e.target.value)}/>
      <select className="filter-select" aria-label="Research category" value={category} onChange={e => setCategory(e.target.value)}>
        <option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select>
      <select className="filter-select" aria-label="Source" value={source} onChange={e => setSource(e.target.value)}>
        <option value="">All sources</option>{["NASA", "ESA", "arXiv", "Crossref", "OpenAlex"].map(s => <option key={s}>{s}</option>)}</select>
      <select className="filter-select" aria-label="Sort by publication date" value={sort} onChange={e => setSort(e.target.value as typeof sort)}>
        <option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></div>
    {!onlySaved && feed.data && Object.entries(feed.data.sources).some(([, ok]) => !ok) &&
      <div className="notice">Some sources are unavailable: {Object.entries(feed.data.sources).filter(([, ok]) => !ok).map(([s]) => s).join(", ")}. Refresh to retry.</div>}
    {error && <Notice error={error}/>}
    {(onlySaved ? saved.loading : feed.loading) ? <Loading/> : (onlySaved ? saved.error : feed.error) ?
      <Notice error={(onlySaved ? saved.error : feed.error)} retry={onlySaved ? saved.reload : feed.reload}/> :
      items?.length ? <div className="updates-grid">{items.map(i => <article className="panel stack update-card" key={i.id}>
        {i.image && <div className="update-image"><CelestialImage src={i.image} alt="Source illustration" kind="galaxy"/></div>}
        <div className="button-row"><span className="pill">{i.source}</span><span className="pill">{i.category}</span>{i.kind === "preprint" && <span className="pill">Preprint</span>}</div>
        <h2><Link href={`/dashboard/updates/${i.id}`}>{i.title} →</Link></h2>
        <p>{i.summary ? `Source excerpt · ${i.summary}` : "Read the original source for details."}</p>
        <small className="muted">Published {i.published ?? "date unavailable"} · Retrieved {i.retrieved_at.slice(0, 10)}</small>
        <details className="reference-item"><summary>Reference details</summary>
          {i.authors?.length ? <p>{i.authors.join(", ")}</p> : <p>Source: {i.source}</p>}
          {i.journal && <p>{i.journal}</p>}{i.doi && <p>DOI {i.doi}</p>}
          <a className="text-button" href={i.url} target="_blank" rel="noreferrer">Original publication ↗</a></details>
        <div className="button-row"><button className="secondary-button" disabled={busy === i.id} onClick={() => void bookmark(i)}>{savedIds.has(i.id) ? "Remove bookmark" : "Bookmark"}</button>
          {i.related_theory && <Link className="text-button" href={`/dashboard/theories/${i.related_theory}`}>Related theory →</Link>}</div>
      </article>)}</div> : <div className="empty-state">No matching updates.</div>}
  </>;
}

export function UpdateDetail({ id }: { id: string }) {
  const result = useRemote<Update>(`/api/space-updates/articles/${id}`);
  const objects = useRemote<ObjectGuide[]>("/api/objects");
  const i = result.data;
  const mentioned = objects.data?.filter(o => i && [o.name, ...o.aliases].some(name =>
    name.length > 3 && `${i.title} ${i.summary}`.toLowerCase().includes(name.toLowerCase()))) ?? [];
  if (result.loading) return <Loading/>;
  if (!i || result.error) return <Notice error={result.error || "Update unavailable."} retry={result.reload}/>;
  return <><Link className="back-link" href="/dashboard/updates">← Space Updates</Link>
    <Heading eyebrow={i.source} title={i.title}>Published {i.published ?? "date unavailable"} · Retrieved {i.retrieved_at.slice(0, 10)}</Heading>
    {i.image && <figure className="article-image"><CelestialImage src={i.image} alt="Source illustration" kind="galaxy"/></figure>}
    <article className="panel stack reading-panel"><span className="pill">{i.category}</span>
      <h2>Source summary</h2><p>{i.summary || "The source did not provide a summary."}</p>
      {i.authors?.length ? <p>{i.authors.join(", ")}</p> : null}
      {i.related_theory && <Link className="text-button" href={`/dashboard/theories/${i.related_theory}`}>Related theory →</Link>}
      {mentioned.map(o => <Link className="text-button" key={o.slug} href={`/dashboard/explore/${o.slug}`}>Explore {o.name} →</Link>)}
      <Link className="text-button" href={`/dashboard/research?q=${encodeURIComponent(i.title.slice(0, 140))}`}>Search related research →</Link>
      <a className="text-button" href={i.url} target="_blank" rel="noreferrer">Read original publication ↗</a></article></>;
}

export function LearningDashboard() {
  const featured = useRemote<Theory>("/api/theories/featured");
  const all = useRemote<Theory[]>("/api/theories");
  const progress = useRemote<Progress[]>("/api/learning/progress");
  const feed = useRemote<Feed>("/api/space-updates");
  const bookmarks = useRemote<Update[]>("/api/space-updates/bookmarks");
  const recent = progress.data?.filter(p => p.viewed_at).sort((a, b) => (b.viewed_at ?? "").localeCompare(a.viewed_at ?? ""))[0];
  const recentTheory = all.data?.find(t => t.slug === recent?.slug);
  const recommended = all.data?.filter(t => recentTheory?.related.includes(t.slug)).slice(0, 3) ?? [];
  const publications = feed.data?.items.filter(i => i.kind === "publication" || i.kind === "preprint").slice(0, 3);
  return <>
    <div className="section-title"><h2>Scientific learning</h2><Link href="/dashboard/theories">Theory Explorer →</Link></div>
    <div className="learning-grid">
      {featured.data && <Link className="panel stack" href={`/dashboard/theories/${featured.data.slug}`}><span className="pill">Featured theory of the day</span>
        <h2>{featured.data.name}</h2><p>{featured.data.beginner}</p></Link>}
      <div className="panel stack"><span className="pill">Continue learning</span>{recentTheory ?
        <Link className="text-button" href={`/dashboard/theories/${recentTheory.slug}`}>{recentTheory.name} · {recent?.progress}% →</Link> :
        <Link className="text-button" href="/dashboard/theories">Browse theories →</Link>}</div>
      <div className="panel stack"><span className="pill">Recommended connections</span>{recommended.length ? recommended.map(t =>
        <Link className="text-button" key={t.slug} href={`/dashboard/theories/${t.slug}`}>{t.name} →</Link>) :
        <p>Open a theory to see its related concepts here.</p>}</div>
    </div>
    <div className="section-title"><h2>Latest space discoveries</h2><Link href="/dashboard/updates">Space Updates →</Link></div>
    {feed.loading ? <Loading/> : feed.error ? <Notice error={feed.error} retry={feed.reload}/> :
      <div className="panel stack">{feed.data?.items.slice(0, 3).map(i => <a className="text-button" key={i.id} href={i.url} target="_blank" rel="noreferrer">{i.title} · {i.source} ↗</a>)}</div>}
    <div className="section-title"><h2>Recently published research</h2></div>
    <div className="panel stack">{publications?.length ? publications.map(i => <a className="text-button" key={i.id} href={i.url} target="_blank" rel="noreferrer">{i.title} ↗</a>) :
      <p>Research metadata will appear when available.</p>}</div>
    <div className="section-title"><h2>Saved research updates</h2><Link href="/dashboard/updates">Manage →</Link></div>
    <div className="panel stack">{bookmarks.data?.length ? bookmarks.data.slice(0, 3).map(i =>
      <a className="text-button" key={i.id} href={i.url} target="_blank" rel="noreferrer">{i.title} ↗</a>) : <p>No bookmarked updates yet.</p>}</div>
  </>;
}
