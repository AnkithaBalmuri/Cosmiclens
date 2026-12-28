"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CelestialDoodle } from "@/components/CelestialScene";
import { CelestialImage } from "@/components/CelestialImage";
import { SolarSystemOrrery } from "@/components/SolarSystemOrrery";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLibrary, type Guide, type ObjectGuide, type Paper } from "@/lib/library";
import { useRemote } from "@/lib/workspace";
import { Heading, Loading, Notice } from "./Shared";
import { ResearchDocuments } from "./ResearchViews";
import type { NasaImage } from "@/lib/workspace";

function SaveItem({ kind, id }: { kind: "object" | "guide" | "paper"; id: string }) {
  const library = useLibrary();
  const current = library.data?.find(s => s.kind === kind && s.id === id);
  const [error, setError] = useState("");
  async function save(saved: boolean, progress = current?.progress ?? 0, notes = current?.notes ?? "") {
    try { setError(""); await library.save({ kind, id, saved, progress, notes }); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not save."); }
  }
  return <div className="stack"><div className="button-row">
    <button className="secondary-button" onClick={() => void save(!current?.saved)}>{current?.saved ? "★ Saved" : "☆ Save"}</button>
    {kind === "guide" && <button className="secondary-button" onClick={() => void save(!!current?.saved, current?.progress === 100 ? 0 : 100)}>
      {current?.progress === 100 ? "Completed ✓" : "Mark as read"}</button>}</div>
    {kind === "paper" && <form className="inline-form" onSubmit={e => {
      e.preventDefault(); const data = new FormData(e.currentTarget); void save(true, 0, String(data.get("notes") ?? ""));
    }}><input name="notes" key={current?.notes ?? ""} defaultValue={current?.notes ?? ""} placeholder="Personal notes" maxLength={5000}/>
      <button className="primary-button">Save notes</button></form>}
    {(error || library.error) && <Notice error={error || library.error}/>}</div>;
}

function AtlasThumbnail({ object }: { object: ObjectGuide }) {
  const target = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!target.current) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    });
    observer.observe(target.current);
    return () => observer.disconnect();
  }, []);
  const detail = useRemote<ObjectGuide>(visible ? `/api/objects/${encodeURIComponent(object.slug)}` : null);
  const image: NasaImage | null | undefined = detail.data?.image;
  return <div ref={target} className="atlas-orb">
    {image ? <CelestialImage src={image.thumbnail} alt={image.title} kind={object.category === "Galaxies" ? "galaxy" : object.category === "Black Holes" ? "hole" : "planet"}/> :
      <CelestialDoodle kind={object.category === "Galaxies" ? "galaxy" : object.category === "Black Holes" ? "hole" : object.category === "Stars" ? "sparkle" : "planet"}/>}
  </div>;
}

function BookmarkButton({ saved, onClick }: { saved: boolean; onClick: () => void }) {
  return <button type="button" className="bookmark-toggle" aria-pressed={saved} onClick={onClick}>
    {saved ? "★ Saved" : "☆ Save"}</button>;
}

export function ExploreLibrary() {
  const router = useRouter();
  const library = useLibrary();
  const [savedOnly, setSavedOnly] = useState(false);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const result = useRemote<ObjectGuide[]>(`/api/objects?q=${encodeURIComponent(query)}&category=${encodeURIComponent(category)}`);
  const suggestions = useRemote<ObjectGuide[]>(input.length >= 2 ? `/api/objects?q=${encodeURIComponent(input)}` : null);
  useEffect(() => { try { setHistory(JSON.parse(localStorage.getItem("cosmiclens:object-history") ?? "[]")); } catch { /* empty history */ } }, []);
  function search(value: string) {
    const q = value.trim(); setInput(q); setQuery(q);
    if (q) { const next = [q, ...history.filter(h => h !== q)].slice(0, 8); setHistory(next); localStorage.setItem("cosmiclens:object-history", JSON.stringify(next)); }
    const exact = suggestions.data?.find(o => [o.name, o.slug, ...o.aliases].some(n => n.toLowerCase() === q.toLowerCase()));
    if (exact) router.push(`/dashboard/explore/${exact.slug}`);
  }
  const objects = savedOnly ? result.data?.filter(o => library.data?.some(s => s.kind === "object" && s.id === o.slug && s.saved)) : result.data;
  return <><Heading eyebrow="Celestial atlas" title="Explore Space">Discover objects across the universe in the CosmicLens atlas.</Heading>
    <SolarSystemOrrery/>
    <div className="section-title"><h2>Celestial atlas</h2></div>
    <form className="inline-form" onSubmit={e => { e.preventDefault(); search(input); }}>
      <input value={input} onChange={e => setInput(e.target.value)} list="object-suggestions" placeholder="Search Andromeda, M42, Jupiter…" aria-label="Search celestial objects"/>
      <datalist id="object-suggestions">{suggestions.data?.slice(0, 8).map(o => <option key={o.slug} value={o.name}/>)}</datalist>
      <select className="filter-select" value={category} onChange={e => setCategory(e.target.value)} aria-label="Object category">
        <option value="">All objects</option>{["Galaxies", "Nebulae", "Planets", "Stars", "Solar System", "Black Holes"].map(c => <option key={c}>{c}</option>)}</select>
      <button className="primary-button">Search</button>
      <button type="button" className="secondary-button" onClick={() => { setSavedOnly(!savedOnly); setQuery(""); setInput(""); setCategory(""); }}>Saved</button></form>
    {!!history.length && <div className="button-row history-chips"><span className="muted">Recent searches</span>{history.map(h =>
      <button key={h} className="pill" onClick={() => search(h)}>{h}</button>)}</div>}
    {result.loading ? <Loading/> : result.error ? <Notice error={result.error} retry={result.reload}/> :
      objects?.length ? <div className="card-grid">{objects.map(o => <Link className="panel atlas-card" href={`/dashboard/explore/${o.slug}`} key={o.slug}>
        <AtlasThumbnail object={o}/>
        <span className="pill">{o.category}</span><h2>{o.name}</h2><p>{o.distance}</p><span className="text-button">Explore object →</span>
      </Link>)}</div> : <div className="empty-state">No matching objects in the curated atlas. Try another name or catalogue number.</div>}
  </>;
}

export function ObjectDetail({ slug }: { slug: string }) {
  const result = useRemote<ObjectGuide>(`/api/objects/${encodeURIComponent(slug)}`);
  const all = useRemote<ObjectGuide[]>("/api/objects");
  const o = result.data;
  if (result.loading) return <Loading/>;
  if (!o || result.error) return <Notice error={result.error || "Object not found."} retry={result.reload}/>;
  return <><Link className="back-link" href="/dashboard/explore">← Celestial atlas</Link>
    <Heading eyebrow={o.category} title={o.name}>{o.aliases.join(" · ")}</Heading>
    {o.image && <figure className="article-image"><img src={o.image.thumbnail} alt={o.image.title}/><figcaption>{o.image.credit} · {o.image.title}</figcaption></figure>}
    <div className="detail-grid"><article className="panel stack"><h2>Scientific overview</h2><p>{o.explanation}</p>
      <h2>Physical characteristics</h2><p>{o.characteristics}</p><h2>Discovery history</h2><p>{o.discovery}</p>
      <h2>Did you know?</h2><p>{o.fact}</p></article>
      <aside className="panel stack"><h2>Object data</h2><dl className="data-list">
        {[["Classification", o.category], ["Distance", o.distance], ["Sky position", o.constellation], ["Dimensions", o.size]].map(([k,v]) =>
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><SaveItem kind="object" id={o.slug}/>
        <h2>References</h2><a className="text-button" href={o.source} target="_blank" rel="noreferrer">NASA reference ↗</a>
        {o.esa && <a className="text-button" href={o.esa} target="_blank" rel="noreferrer">ESA Hubble reference ↗</a>}</aside></div>
    <div className="section-title"><h2>Related objects and theories</h2></div><div className="button-row">
      {o.related.map(s => <Link className="secondary-button" key={s} href={`/dashboard/explore/${s}`}>{all.data?.find(x => x.slug === s)?.name ?? s}</Link>)}
      {o.theories.map(s => <Link className="secondary-button" key={s} href={`/dashboard/theories/${s}`}>{s.replaceAll("-", " ")}</Link>)}
      <Link className="secondary-button" href={`/dashboard/research?q=${encodeURIComponent(o.name)}`}>Related research →</Link></div>
    <ObjectPapers name={o.name}/>
  </>;
}

function ObjectPapers({ name }: { name: string }) {
  const result = useRemote<{ items: Paper[] }>(`/api/papers?q=${encodeURIComponent(name)}`);
  return <><div className="section-title"><h2>Related publications</h2></div>
    {result.loading ? <Loading/> : result.error ? <Notice error={result.error} retry={result.reload}/> :
      <div className="panel stack">{result.data?.items.slice(0, 4).map(p =>
        <Link className="text-button" key={p.id} href={`/dashboard/research/${p.id}`}>{p.title} · {p.year ?? "Year unavailable"} →</Link>)}
        {!result.data?.items.length && <p>No matching publications were returned.</p>}</div>}</>;
}

export function GuideLibrary({ initialQuery = "" }: { initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const [category, setCategory] = useState("");
  const [saved, setSaved] = useState(false);
  const [sort, setSort] = useState("title");
  const [saveError, setSaveError] = useState("");
  const guides = useRemote<Guide[]>("/api/guides");
  const library = useLibrary();
  const filtered = guides.data?.filter(g => (!category || g.category === category) &&
    (g.title + " " + g.category + " " + g.intro).toLowerCase().includes(q.trim().toLowerCase()) &&
    (!saved || library.data?.some(s => s.kind === "guide" && s.id === g.slug && s.saved)))
    .sort((a, b) => sort === "category" ? a.category.localeCompare(b.category) || a.title.localeCompare(b.title) :
      sort === "progress" ? (library.data?.find(s => s.kind === "guide" && s.id === b.slug)?.progress ?? 0) -
        (library.data?.find(s => s.kind === "guide" && s.id === a.slug)?.progress ?? 0) : a.title.localeCompare(b.title));
  async function toggle(slug: string) {
    const current = library.data?.find(s => s.kind === "guide" && s.id === slug);
    try { setSaveError(""); await library.save({ kind: "guide", id: slug, saved: !current?.saved,
      progress: current?.progress ?? 0, notes: current?.notes ?? "" }); }
    catch (e) { setSaveError(e instanceof Error ? e.message : "Could not save article."); }
  }
  return <><Heading eyebrow="Learning atlas" title="Knowledge Library">Read astronomy guides at your own pace.</Heading>
    <div className="inline-form"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search articles" aria-label="Search articles"/>
      <select className="filter-select" value={category} onChange={e => setCategory(e.target.value)} aria-label="Article category"><option value="">All categories</option>
        {[...new Set(guides.data?.map(g => g.category))].map(c => <option key={c}>{c}</option>)}</select>
      <select className="filter-select" aria-label="Sort articles" value={sort} onChange={e => setSort(e.target.value)}>
        <option value="title">Title</option><option value="category">Category</option><option value="progress">Reading progress</option></select>
      <button className={saved ? "primary-button" : "secondary-button"} onClick={() => setSaved(!saved)}>Saved</button></div>
    {saveError && <Notice error={saveError}/>}
    {guides.loading ? <Loading/> : guides.error ? <Notice error={guides.error} retry={guides.reload}/> :
      <div className="knowledge-grid">{filtered?.map(g => {
        const state = library.data?.find(s => s.kind === "guide" && s.id === g.slug);
        return <article className="panel stack guide-card" key={g.slug}>
          <Link className="stack" href={`/dashboard/knowledge/${g.slug}`}>
            {g.image && <img className="knowledge-image" src={g.image} alt="" loading="lazy"/>}
            <span className="pill">{g.category}</span><h2>{g.title}</h2><p>{g.intro}</p><span className="text-button">Read article →</span>
          </Link>
          <small className="muted">{state?.progress === 100 ? "Completed" : "Beginner · Advanced"}</small>
          <div className="progress-track"><span style={{ width: `${state?.progress ?? 0}%` }}/></div>
          <BookmarkButton saved={!!state?.saved} onClick={() => void toggle(g.slug)}/>
        </article>;
      })}</div>}
    {!guides.loading && !guides.error && !filtered?.length && <div className="empty-state">No articles match this view.{" "}
      <button className="text-button" onClick={() => { setQ(""); setCategory(""); setSaved(false); }}>Clear filters</button></div>}</>;
}

export function GuideDetail({ slug }: { slug: string }) {
  const result = useRemote<Guide>(`/api/guides/${encodeURIComponent(slug)}`);
  const [advanced, setAdvanced] = useState(false);
  const g = result.data;
  if (result.loading) return <Loading/>;
  if (!g || result.error) return <Notice error={result.error || "Article not found."} retry={result.reload}/>;
  return <><Link className="back-link" href="/dashboard/knowledge">← Knowledge Library</Link>
    <Heading eyebrow={g.category} title={g.title}>{g.intro}</Heading>
    {g.image && <figure className="article-image"><img src={g.image} alt={`Illustration for ${g.title}`}/>
      <figcaption>{g.image_credit} {g.image_source && <a href={g.image_source} target="_blank" rel="noreferrer"> · Image source ↗</a>}</figcaption></figure>}
    <article className="panel stack reading-panel"><div className="button-row">
      <button className={!advanced ? "primary-button" : "secondary-button"} onClick={() => setAdvanced(false)}>Beginner</button>
      <button className={advanced ? "primary-button" : "secondary-button"} onClick={() => setAdvanced(true)}>Advanced</button></div>
      <h2>Scientific background</h2>{(advanced ? [g.advanced, ...g.beginner] : g.beginner).map(p => <p key={p}>{p}</p>)}
      <h2>Key principles</h2><ul>{g.principles.map(p => <li key={p}>{p}</li>)}</ul><p className="equation">{g.equation}</p>
      <h2>Real-world observations</h2><p>{g.observation}</p><h2>Interesting fact</h2><p>{g.fact}</p>
      <h2>Further reading</h2><Link className="text-button" href={`/dashboard/theories/${g.theory}`}>Related theory →</Link>
      <a className="text-button" href={g.source} target="_blank" rel="noreferrer">NASA reference ↗</a>
      {g.references.map(r => <a className="text-button" key={r.url} href={r.url} target="_blank" rel="noreferrer">{r.title} ↗</a>)}
      <SaveItem kind="guide" id={slug}/>
    </article><div className="button-row">{g.related.map(s => <Link className="secondary-button" key={s} href={`/dashboard/knowledge/${s}`}>{s.replaceAll("-", " ")}</Link>)}</div></>;
}

export function PaperLibrary({ initialQuery }: { initialQuery: string }) {
  const [q, setQ] = useState(initialQuery || "Black Holes");
  const [query, setQuery] = useState(initialQuery || "Black Holes");
  const [author, setAuthor] = useState("");
  const [year, setYear] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("relevance");
  const [filters, setFilters] = useState("");
  const [saved, setSaved] = useState(false);
  const library = useLibrary();
  const result = useRemote<{ items: Paper[]; sources: Record<string, boolean> }>(saved ? null : `/api/papers?q=${encodeURIComponent(query)}${filters}`);
  function submit(e: FormEvent) { e.preventDefault(); setSaved(false); setQuery(q.trim()); setFilters(`&author=${encodeURIComponent(author)}&year=${year}&category=${encodeURIComponent(category)}&sort=${sort}`.replace("&year=&", "&")); }
  const papers = saved ? library.data?.filter(s => s.kind === "paper" && s.saved).map(s => s.item as Paper) : result.data?.items;
  return <><Heading eyebrow="Scientific publications" title="Research Library">Search real scholarly metadata and keep papers with personal notes.</Heading>
    <form className="panel stack" onSubmit={submit}><div className="inline-form"><input value={q} onChange={e => setQ(e.target.value)} minLength={2} required placeholder="Topic or DOI" aria-label="Search papers"/>
      <button className="primary-button">Search papers</button><button type="button" className="secondary-button" onClick={() => setSaved(!saved)}>Saved papers</button></div>
      <div className="filter-row"><input value={author} onChange={e => setAuthor(e.target.value)} placeholder="Author" aria-label="Author filter"/>
        <input value={year} onChange={e => setYear(e.target.value)} type="number" min="1500" max="2100" placeholder="Year" aria-label="Publication year"/>
        <input value={category} onChange={e => setCategory(e.target.value)} placeholder="Category" aria-label="Category filter"/>
        <select value={sort} onChange={e => setSort(e.target.value)}><option value="relevance">Relevance</option><option value="newest">Newest</option></select></div></form>
    {result.loading && !saved ? <Loading/> : result.error && !saved ? <Notice error={result.error} retry={result.reload}/> :
      <div className="stack">{papers?.map(p => <Link className="panel stack" key={p.id} href={`/dashboard/research/${p.id}`}>
        <span className="pill">{p.source} · {p.year ?? "Year unavailable"}</span><h2>{p.title}</h2>
        <small className="muted">{p.authors.slice(0, 5).join(", ")} · {p.journal ?? "Journal unavailable"}</small>
        <p>{p.abstract.slice(0, 220) || "Abstract unavailable from this provider."}</p><span className="text-button">Read paper details →</span>
      </Link>)}</div>}
    {!result.loading && !papers?.length && <div className="empty-state">No papers in this view.</div>}
    <ResearchDocuments/></>;
}

export function PaperDetail({ id }: { id: string }) {
  const result = useRemote<Paper>(`/api/papers/${encodeURIComponent(id)}`);
  const p = result.data;
  if (result.loading) return <Loading/>;
  if (!p || result.error) return <Notice error={result.error || "Paper not found."} retry={result.reload}/>;
  return <><Link className="back-link" href="/dashboard/research">← Research Library</Link>
    <Heading eyebrow={p.source} title={p.title}>{p.authors.join(", ")}</Heading>
    <article className="panel stack reading-panel"><p>{p.journal ?? "Journal unavailable"} · {p.year ?? "Year unavailable"}</p>
      {p.doi && <p>DOI {p.doi}</p>}<h2>Abstract</h2><p>{p.abstract || "This provider did not supply an abstract."}</p>
      {!!p.keywords.length && <p>Keywords · {p.keywords.join(", ")}</p>}
      {p.sections?.methodology && <><h2>Methodology from abstract</h2><p>{p.sections.methodology}</p></>}
      {p.sections?.findings && <><h2>Findings from abstract</h2><p>{p.sections.findings}</p></>}
      {p.sections?.limitations && <><h2>Limitations from abstract</h2><p>{p.sections.limitations}</p></>}
      <a className="text-button" href={p.url} target="_blank" rel="noreferrer">Original publication ↗</a><SaveItem kind="paper" id={id}/></article></>;
}
