"use client";

import Link from "next/link";
import { useRemote, type Discovery } from "@/lib/workspace";
import type { Progress } from "@/lib/theories";

export function WorkspaceStats({ discoveries, loading, error }: {
  discoveries: Discovery[] | null; loading: boolean; error: string;
}) {
  const progress = useRemote<Progress[]>("/api/learning/progress");
  const entries = loading || error || !discoveries ? null : discoveries;
  const stats = [
    { label: "Sky memories", value: entries?.filter(d => d.kind === "memory").length, href: "/dashboard/discoveries", icon: "☾" },
    { label: "Discoveries", value: entries?.length, href: "/dashboard/discoveries", icon: "✦" },
    { label: "Bookmarked entries", value: entries?.filter(d => d.saved).length, href: "#saved-discoveries", icon: "☆" },
    { label: "Theories completed", value: progress.loading || progress.error ? undefined : progress.data?.filter(p => p.completed).length,
      href: "/dashboard/theories", icon: "◎" }
  ];
  return <section className="workspace-stats" aria-label="Workspace statistics">
    {stats.map(s => <Link className="stat-card" href={s.href} key={s.label}>
      <span className="stat-icon" aria-hidden="true">{s.icon}</span>
      <span><strong>{s.value == null ? "—" : s.value}</strong><small>{s.label}</small></span>
    </Link>)}
    {(error || progress.error) && <p className="stat-note">Some statistics are currently unavailable.</p>}
  </section>;
}
