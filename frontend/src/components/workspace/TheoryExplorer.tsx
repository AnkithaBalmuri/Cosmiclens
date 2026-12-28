"use client";

import Link from "next/link";
import { TheoryArtwork } from "@/components/TheoryArtwork";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Background, Controls, ReactFlow, type Edge, type Node } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useAuth } from "@/components/AuthProvider";
import { useRemote } from "@/lib/workspace";
import type { Progress, Reference, Theory, Update } from "@/lib/theories";
import { EmptyIllustration, Heading, Loading, Notice } from "./Shared";

const categories = ["Cosmology", "General Relativity", "Quantum Physics", "Black Hole Physics",
  "Dark Matter and Dark Energy", "Space-Time", "Stellar Evolution", "Planetary Formation", "Astrophysics", "Origin of the Universe"];

function TheoryCard({ theory: t, progress }: { theory: Theory; progress?: Progress }) {
  return <Link className="panel stack theory-card" href={`/dashboard/theories/${t.slug}`}>
    <div className="theory-card-art"><TheoryArtwork slug={t.slug}/></div>
    <span className="pill">{t.category}</span><h2>{t.name}</h2><p>{t.beginner}</p>
    <small className="muted">{progress?.completed ? "Completed" : progress?.saved ? "Saved theory" : t.year}</small>
    {progress && progress.progress > 0 && <div className="progress-track"><span style={{ width: `${progress.progress}%` }}/></div>}
    <span className="theory-read">Read theory <span aria-hidden="true">→</span></span>
  </Link>;
}
export function TheoryExplorer() {
  const theories = useRemote<Theory[]>("/api/theories");
  const progress = useRemote<Progress[]>("/api/learning/progress");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [filter, setFilter] = useState<"all" | "saved" | "completed" | "recent">("all");
  const [compare, setCompare] = useState(false);
  const [selected, setSelected] = useState<string[]>(["big-bang", "steady-state"]);
  const comparison = useRemote<{ pair: string[]; explanation: string }[]>(compare && selected.length >= 2 ?
    `/api/theories/compare?slugs=${selected.join(",")}` : null);
  const bySlug = new Map(progress.data?.map(p => [p.slug, p]));
  const filtered = theories.data?.filter(t => (!category || t.category === category) &&
    (filter === "all" || (filter === "saved" && bySlug.get(t.slug)?.saved) ||
      (filter === "completed" && bySlug.get(t.slug)?.completed) || (filter === "recent" && bySlug.get(t.slug)?.viewed_at)) &&
    `${t.name} ${t.category} ${t.beginner}`.toLowerCase().includes(q.toLowerCase()));
  if (filter === "recent") filtered?.sort((a, b) => (bySlug.get(b.slug)?.viewed_at ?? "").localeCompare(bySlug.get(a.slug)?.viewed_at ?? ""));
  const chosen = selected.map(s => theories.data?.find(t => t.slug === s)).filter((t): t is Theory => Boolean(t));
  function toggle(slug: string) {
    setSelected(prev => prev.includes(slug) ? prev.filter(s => s !== slug) : prev.length < 4 ? [...prev, slug] : prev);
  }
  return <><Heading eyebrow="Scientific learning" title="Theory Explorer">Explore evidence, equations and open questions across astronomy and physics.</Heading>
    <div className="button-row"><button className={!compare ? "primary-button" : "secondary-button"} onClick={() => setCompare(false)}>Browse theories</button>
      <button className={compare ? "primary-button" : "secondary-button"} onClick={() => setCompare(true)}>Compare theories</button></div>
    {theories.loading ? <Loading/> : theories.error ? <Notice error={theories.error} retry={theories.reload}/> : compare ?
      <div className="panel stack"><h2>Compare theories</h2><p>Select two to four theories.</p>
        <div className="compare-options">{theories.data?.map(t => <label key={t.slug} className="check-label">
          <input type="checkbox" checked={selected.includes(t.slug)} disabled={!selected.includes(t.slug) && selected.length >= 4} onChange={() => toggle(t.slug)}/>{t.name}</label>)}</div>
        {chosen.length < 2 ? <div className="empty-state">Select at least two theories.</div> :
          <div className="comparison-wrap"><table className="comparison"><thead><tr><th>Aspect</th>{chosen.map(t => <th key={t.slug}><Link href={`/dashboard/theories/${t.slug}`}>{t.name}</Link></th>)}</tr></thead>
            <tbody>{([["Principles", "principles"], ["Explanation", "beginner"], ["Evidence", "evidence"],
              ["Predictions", "prediction"], ["Observations", "observations"], ["Limitations", "limitations"], ["History", "history"], ["Acceptance", "acceptance"]] as const).map(([label, key]) =>
              <tr key={key}><th>{label}</th>{chosen.map(t => <td key={t.slug}>{Array.isArray(t[key]) ? (t[key] as string[]).join(" · ") : t[key]}</td>)}</tr>)}</tbody></table></div>}
        {comparison.loading ? <Loading/> : comparison.error ? <Notice error={comparison.error} retry={comparison.reload}/> :
          comparison.data?.map(c => <section className="reference-item" key={c.pair.join(":")}><h3>{c.pair.join(" / ")}</h3><p>{c.explanation}</p></section>)}
      </div> : <>
      <div className="inline-form"><input aria-label="Search theories" placeholder="Search theories" value={q} onChange={e => setQ(e.target.value)}/>
        <select className="filter-select" aria-label="Theory category" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select>
        <select className="filter-select" aria-label="Learning tracker filter" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}>
          <option value="all">All learning</option><option value="saved">Saved theories</option>
          <option value="completed">Completed</option><option value="recent">Recently viewed</option></select></div>
      {progress.error && <Notice error={progress.error} retry={progress.reload}/>}
      {filtered?.length ? <div className="theory-grid">{filtered.map(t => <TheoryCard key={t.slug} theory={t} progress={bySlug.get(t.slug)}/>)}</div> :
        <div className="empty-state"><EmptyIllustration/><strong>No matching theories</strong>
          <p>Try another search or clear your filters to explore the collection.</p>
          <button className="secondary-button" onClick={() => { setQ(""); setCategory(""); setFilter("all"); }}>Clear filters</button>
        </div>}
    </>}
  </>;
}

function ConnectionGraph({ theory, all }: { theory: Theory; all: Theory[] }) {
  const router = useRouter();
  const { nodes, edges } = useMemo(() => {
    const related = theory.related.map(s => all.find(t => t.slug === s)).filter((t): t is Theory => Boolean(t));
    const nodes: Node[] = [{ id: theory.slug, position: { x: 240, y: 145 }, data: { label: theory.name }, className: "graph-center" },
      ...related.map((t, i) => ({ id: t.slug, position: { x: 240 + 230 * Math.cos(2 * Math.PI * i / related.length),
        y: 145 + 135 * Math.sin(2 * Math.PI * i / related.length) }, data: { label: t.name } }))];
    const edges: Edge[] = related.map(t => ({ id: `${theory.slug}-${t.slug}`, source: theory.slug, target: t.slug }));
    return { nodes, edges };
  }, [theory, all]);
  return <div className="connection-graph"><ReactFlow key={theory.slug} nodes={nodes} edges={edges} fitView
    nodesDraggable={false} nodesConnectable={false} elementsSelectable={false}
    onNodeClick={(_, node) => { if (node.id !== theory.slug) router.push(`/dashboard/theories/${node.id}`); }}>
    <Background/><Controls showInteractive={false}/></ReactFlow></div>;
}
function Illustration({ theory }: { theory: Theory }) {
  const expanding = ["Cosmology", "Origin of the Universe"].includes(theory.category) || theory.slug === "dark-energy";
  const kind = theory.slug === "wormholes" ? "throat" : theory.slug === "dark-matter" ? "halo" :
    expanding ? "expansion" : theory.category === "Black Hole Physics" ? "horizon" :
    theory.category === "Quantum Physics" || theory.slug === "gravitational-waves" ? "wave" :
    theory.category === "Planetary Formation" ? "disk" : theory.category === "Stellar Evolution" ? "stellar" : "cone";
  const captions = { expansion: "Conceptual increase in scale", horizon: "Schematic horizon and surrounding region",
    wave: "Illustrative oscillation", disk: "Schematic rotating disk", stellar: "Schematic stellar sequence", cone: "Conceptual light cone",
    throat: "Hypothetical wormhole throat", halo: "Schematic matter halo" };
  return <figure className="theory-illustration"><svg viewBox="0 0 340 130" role="img" aria-label={captions[kind]}>
    {expanding ? [22, 35, 49].map((r, i) => <g key={r} stroke="#b6a2ff" fill="#302755">
      <circle cx={52 + i * 115} cy="52" r={r}/>{[-.45, 0, .45].map(x => <circle key={x} cx={52 + i * 115 + x * r} cy="52" r="2" fill="#a9e7ef"/>)}</g>) :
      kind === "throat" ? <g fill="none" stroke="#b6a2ff" strokeWidth="2">
        <path d="M45 15 Q125 20 145 50 Q170 65 195 50 Q215 20 295 15 M45 115 Q125 110 145 80 Q170 65 195 80 Q215 110 295 115"/>
        <ellipse cx="170" cy="65" rx="12" ry="19"/><text x="150" y="103" fill="#dcd3ff" stroke="none" fontSize="10">Throat</text></g> :
      kind === "halo" ? <g><circle cx="170" cy="65" r="53" fill="#4a397c" stroke="#b6a2ff"/>
        <ellipse cx="170" cy="65" rx="40" ry="11" fill="#a69bf0"/><text x="229" y="28" fill="#dcd3ff" fontSize="10">Halo</text></g> :
      kind === "horizon" ? <g><ellipse cx="170" cy="65" rx="100" ry="22" fill="#554589" stroke="#b6a2ff"/>
        <circle cx="170" cy="65" r="37" fill="#101126" stroke="#c1afff" strokeWidth="2"/><path d="M205 41l48-21" stroke="#a9e7ef"/>
        <text x="256" y="22" fill="#dcd3ff" fontSize="10">Horizon</text></g> :
      kind === "wave" ? <g fill="none"><path d="M12 65H328" stroke="#77749c"/>
        <path d="M12 65 Q32 12 52 65 T92 65 T132 65 T172 65 T212 65 T252 65 T292 65 T332 65" stroke="#b6a2ff" strokeWidth="3"/></g> :
      kind === "disk" ? <g stroke="#b6a2ff" fill="none">{[25, 47, 70, 98].map(r =>
        <ellipse key={r} cx="170" cy="65" rx={r} ry={r / 3}/>)}
        <circle cx="170" cy="65" r="11" fill="#ffe5ab" stroke="none"/></g> :
      kind === "stellar" ? <g><path d="M45 12v100h255" fill="none" stroke="#9e96cb"/>
        {[0, 1, 2, 3, 4, 5].map(i => <circle key={i} cx={65 + i * 42} cy={23 + i * 15} r="5" fill={i < 2 ? "#a9e7ef" : "#c0a3ff"}/>)}
        <text x="135" y="126" fill="#dcd3ff" fontSize="10">Cooler →</text><text x="5" y="20" fill="#dcd3ff" fontSize="10">Bright</text></g> :
      <g stroke="#b6a2ff" fill="#393062"><path d="M112 12 L170 65 L228 12 Z M112 118 L170 65 L228 118 Z"/>
        <path d="M170 5v120 M90 65h160" fill="none" stroke="#a9e7ef"/><text x="178" y="13" fill="#dcd3ff" stroke="none" fontSize="10">Time</text></g>}
  </svg><figcaption>{captions[kind]} · not to scale</figcaption></figure>;
}
export function ReferenceList({ refs }: { refs: Reference[] }) {
  return <div className="stack">{refs.map(r => <article className="reference-item" key={r.url}>
    <a className="text-button" href={r.url} target="_blank" rel="noreferrer">{r.title} ↗</a>
    <small>{r.authors.join(", ")} {r.year ? `· ${r.year}` : ""} {r.journal ? `· ${r.journal}` : ""}</small>
    {r.doi && <small>DOI {r.doi}</small>}{r.abstract && <p>Abstract excerpt · {r.abstract}</p>}
  </article>)}</div>;
}
export function TheoryDetail({ slug }: { slug: string }) {
  const { request } = useAuth();
  const detail = useRemote<Theory>(`/api/theories/${encodeURIComponent(slug)}`);
  const all = useRemote<Theory[]>("/api/theories");
  const progress = useRemote<Progress[]>("/api/learning/progress");
  const papers = useRemote<Update[]>(`/api/theories/${encodeURIComponent(slug)}/research`);
  const [level, setLevel] = useState<"beginner" | "advanced">("beginner");
  const [notes, setNotes] = useState("");
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const item = progress.data?.find(p => p.slug === slug);
  useEffect(() => { void request(`/api/learning/progress/${slug}`, { method: "PATCH", body: JSON.stringify({ viewed: true }) })
    .then(() => progress.reload()).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not record view.")); }, [slug]); // record each visit
  useEffect(() => { if (item) { setNotes(item.notes); setPercent(item.progress); } }, [item]);
  async function save(changes: Partial<Pick<Progress, "saved" | "completed" | "progress" | "notes">>) {
    setBusy(true); setError(""); setMessage("");
    try { await request(`/api/learning/progress/${slug}`, { method: "PATCH", body: JSON.stringify(changes) });
      setMessage("Learning progress saved."); progress.reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "Save failed."); }
    finally { setBusy(false); }
  }
  if (detail.loading) return <Loading/>;
  if (detail.error || !detail.data) return <Notice error={detail.error || "Theory unavailable."} retry={detail.reload}/>;
  const t = detail.data;
  function submit(e: FormEvent) { e.preventDefault(); void save({ notes, progress: percent }); }
  return <><Link className="back-link" href="/dashboard/theories">← Theory Explorer</Link>
    <Heading eyebrow={t.category} title={t.name}>Proposed by {t.proposed} · {t.year}</Heading>
    <div className="button-row"><button className="secondary-button" disabled={busy} onClick={() => void save({ saved: !item?.saved })}>{item?.saved ? "Unsave theory" : "Save theory"}</button>
      <Link className="primary-button" href={`/dashboard/assistant?theory=${slug}`}>Ask theory assistant</Link></div>
    <div className="panel stack"><div className="button-row"><button className={level === "beginner" ? "primary-button" : "secondary-button"} onClick={() => setLevel("beginner")}>Beginner</button>
      <button className={level === "advanced" ? "primary-button" : "secondary-button"} onClick={() => setLevel("advanced")}>Advanced scientific</button></div>
      <h2>Explanation</h2><p>{t[level]}</p><Illustration theory={t}/>
      <h2>Predictions</h2><p>{t.prediction}</p>
      <h2>Historical background</h2><p>{t.history}</p><h2>Main principles</h2><ul className="theory-list">{t.principles.map(p => <li key={p}>{p}</li>)}</ul>
      {t.equation && <><h2>Mathematical expression</h2><div className="equation">{t.equation}</div></>}
      {([["Supporting evidence", t.evidence], ["Observations and experiments", t.observations], ["Limitations", t.limitations],
        ["Criticisms and alternatives", t.alternatives], ["Scientific acceptance", t.acceptance]] as const).map(([label, value]) =>
        <section className="stack" key={label}><h2>{label}</h2><p>{value}</p></section>)}
    </div>
    <div className="section-title"><h2>Connected theories</h2></div>
    {all.data && <ConnectionGraph theory={t} all={all.data}/>}
    <div className="button-row">{t.related.map(s => <Link className="text-button" key={s} href={`/dashboard/theories/${s}`}>{all.data?.find(a => a.slug === s)?.name ?? s} →</Link>)}</div>
    <div className="section-title"><h2>References and original sources</h2></div><div className="panel"><ReferenceList refs={t.references}/></div>
    <div className="section-title"><h2>Recent related publications</h2><span>Publication metadata</span></div>
    {papers.loading ? <Loading/> : papers.error ? <Notice error={papers.error} retry={papers.reload}/> :
      <div className="panel stack">{papers.data?.length ? papers.data.map(p => <article className="reference-item" key={p.id}>
        <a className="text-button" href={p.url} target="_blank" rel="noreferrer">{p.title} ↗</a>
        <small>{p.authors?.join(", ")} · {p.published ?? "Date unavailable"} · {p.journal} · {p.source}</small><p>{p.summary}</p>
      </article>) : <p>No matching publications returned.</p>}</div>}
    <div className="section-title"><h2>Personal learning tracker</h2></div>
    <form className="panel stack" onSubmit={submit}><label>Reading progress · {percent}%<input type="range" min={0} max={100} step={5} value={percent} onChange={e => setPercent(Number(e.target.value))}/></label>
      <label>Personal notes<textarea maxLength={5000} value={notes} onChange={e => setNotes(e.target.value)}/></label>
      <div className="button-row"><button className="primary-button" disabled={busy}>Save progress</button>
        <button type="button" className="secondary-button" disabled={busy} onClick={() => void save({ completed: !item?.completed, progress: item?.completed ? 0 : 100 })}>{item?.completed ? "Mark incomplete" : "Mark completed"}</button></div>
      {error && <Notice error={error}/ >}{message && <p role="status">{message}</p>}
    </form></>;
}
