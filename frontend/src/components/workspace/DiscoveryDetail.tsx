"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiBase } from "@/lib/api";
import { LocationSummary } from "@/components/LocationPicker";
import { formatDate, useRemote, type Discovery, type Knowledge, type NasaImage } from "@/lib/workspace";
import { Heading, Loading, Notice } from "./Shared";

export function DiscoveryDetail({ id }: { id: string }) {
  const { data, loading, error, reload } = useRemote<Discovery>(`/api/discoveries/${encodeURIComponent(id)}`);
  const { request } = useAuth();
  const category = data?.analysis?.category;
  const related = useRemote<Knowledge[]>(category && category !== "Unclassified" ? `/api/space/library?q=${encodeURIComponent(category)}` : null);
  const images = useRemote<NasaImage[]>(category && category !== "Unclassified" ? `/api/space/search?q=${encodeURIComponent(category)}` : null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  async function act(remove: boolean) {
    if (!data || (remove && !window.confirm("Delete this discovery and its image?"))) return;
    setBusy(true); setActionError("");
    try {
      if (remove) { await request(`/api/discoveries/${id}`, { method: "DELETE" }); router.push("/dashboard/discoveries"); }
      else { await request(`/api/discoveries/${id}/save?saved=${!data.saved}`, { method: "PATCH" }); reload(); }
    } catch (e) { setActionError(e instanceof Error ? e.message : "Action failed."); }
    finally { setBusy(false); }
  }
  if (loading) return <Loading/>;
  if (error || !data?.analysis) return <Notice error={error || "Discovery analysis not found."} retry={reload}/>;
  const analysis = data.analysis;
  return <><Link className="back-link" href="/dashboard/discoveries">← My discoveries</Link>
    <Heading eyebrow="Discovery details" title={analysis.category}>Created {formatDate(data.created_at)}</Heading>
    <div className="detail-grid"><div className="panel"><img className="detail-image" src={`${apiBase}/api/discoveries/${id}/image`} alt="Uploaded sky image"/></div>
      <div className="panel stack"><span className="pill">{analysis.method === "vision_model" ? "AI vision analysis" : "Local image analysis"}</span>
        <h2>Visual description</h2><p>{analysis.visual_description}</p><h2>Interpretation</h2><p>{analysis.explanation}</p>
        {analysis.possible_identification && <><h2>Possible identification</h2>
          <p>{analysis.possible_identification.name} · unverified visual hypothesis</p>
          <p>{analysis.possible_identification.note}</p><a className="text-button" href={analysis.possible_identification.source} target="_blank" rel="noreferrer">Catalog reference ↗</a></>}
        <div className="notice">{analysis.uncertainty}</div>
        {data.location && <LocationSummary value={data.location}/>}
        {data.metadata && <p>Image properties · {data.metadata.width} × {data.metadata.height} · {data.metadata.format}
          {data.metadata.capture_date && ` · ${data.metadata.capture_date} ${data.metadata.capture_time ?? ""}`}</p>}
        {data.metadata?.latitude != null && data.metadata.longitude != null &&
          <p>Capture coordinates · {data.metadata.latitude.toFixed(4)}, {data.metadata.longitude.toFixed(4)}</p>}
        <a className="text-button" href={`${apiBase}/api/discoveries/${id}/original`} target="_blank" rel="noreferrer">Open original image ↗</a>
        <div className="button-row"><button className="primary-button" disabled={busy} onClick={() => void act(false)}>{data.saved ? "Remove from saved" : "Save discovery"}</button>
          <button className="secondary-button" disabled={busy} onClick={() => void act(true)}>Delete</button></div>
        <Link className="text-button" href={`/dashboard/assistant?discovery=${id}`}>Ask the space assistant →</Link>
        <Link className="text-button" href={`/dashboard/knowledge?q=${encodeURIComponent(analysis.category)}`}>Explore related knowledge →</Link>
        {actionError && <Notice error={actionError}/>}</div></div>
    {!!related.data?.length && <><div className="section-title"><h2>Scientific context</h2></div>
      <div className="panel stack">{related.data.slice(0, 2).map(item => <article key={item.slug}><h2>{item.title}</h2><p>{item.text}</p>
        <a className="text-button" href={item.source} target="_blank" rel="noreferrer">NASA reference ↗</a></article>)}</div></>}
    {!!images.data?.length && <><div className="section-title"><h2>Related NASA imagery</h2></div><div className="card-grid">
      {images.data.slice(0, 3).map(item => <article className="discovery-card" key={item.id}><div className="discovery-image"><img src={item.thumbnail} alt={item.title}/></div>
        <div className="card-body"><h3>{item.title}</h3><small>{item.credit}</small><a className="text-button" href={item.source} target="_blank" rel="noreferrer">NASA record ↗</a></div></article>)}
    </div></>}</>;
}
