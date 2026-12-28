"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { SpaceIcon, type SpaceIconName } from "@/components/SpaceIcon";
import { CelestialDoodle, SpaceBot } from "@/components/CelestialScene";
import { CelestialImage } from "@/components/CelestialImage";
import { apiBase } from "@/lib/api";
import { formatDate, type Discovery } from "@/lib/workspace";

export function Heading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  const art = /assistant/i.test(title) ? "sparkle" : /research|knowledge/i.test(title) ? "galaxy" :
    /theory/i.test(title) ? "atom" : /discoveries|memories|profile/i.test(title) ? "moon" :
    /explore/i.test(title) ? "planet" : /updates|upload/i.test(title) ? "orbit" :
    /scientific/i.test(eyebrow) ? "atom" : "sparkle";
  return <div className="section-heading"><div className="heading-doodle"><CelestialDoodle kind={art}/></div>
    <span className="eyebrow"><SpaceIcon name="spark" size={15}/>{eyebrow}</span>
    <h1>{title}</h1>{children && <p>{children}</p>}</div>;
}
export function Notice({ error, retry }: { error: string; retry?: () => void }) {
  return <div className="notice" role="alert">{error} {retry && <button className="text-button" onClick={retry}>Retry</button>}</div>;
}
export function Loading() { return <div className="loading-state illustrated-loading" role="status">
  <span className="loading-planet"><CelestialDoodle kind="planet"/></span>
  <span>Gathering your cosmic view…</span>
</div>; }
export function EmptyIllustration() { return <div className="empty-illustration" aria-hidden="true">
  <CelestialDoodle kind="moon"/><SpaceBot/>
</div>; }
export function ActionLink({ href, icon, title, children }: { href: string; icon: SpaceIconName; title: string; children: ReactNode }) {
  return <Link className="action-card" href={href}><span className="icon-tile"><SpaceIcon name={icon}/></span><strong>{title}</strong>
    <span>{children}</span><SpaceIcon name="arrow" size={17}/></Link>;
}
export function DiscoveryCard({ item }: { item: Discovery }) {
  return <Link href={`/dashboard/discoveries/${item.id}`} className="discovery-card">
    <div className="discovery-image"><CelestialImage src={`${apiBase}/api/discoveries/${item.id}/image`} alt="Your uploaded sky image" kind="moon"/></div>
    <div className="card-body"><span className="pill">{item.analysis?.category ?? "Sky memory"}</span>{item.saved && <span className="pill saved-pill">Saved</span>}
      <h3>{item.memory?.title ?? item.analysis?.visual_description.slice(0, 65) ?? "Sky observation"}</h3>
      <small>{formatDate(item.created_at)}</small></div></Link>;
}
