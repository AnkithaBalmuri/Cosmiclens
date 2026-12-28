"use client";

import { useEffect, useState } from "react";
import { getHealth, type Health } from "@/lib/api";

export function ServiceStatus() {
  const [health, setHealth] = useState<Health | null>(null);
  const [state, setState] = useState<"loading" | "online" | "offline">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    getHealth(controller.signal).then((result) => {
      if (!controller.signal.aborted) { setHealth(result); setState("online"); }
    }).catch(() => {
      if (!controller.signal.aborted || controller.signal.reason?.name === "AbortError") setState("offline");
    }).finally(() => window.clearTimeout(timeout));
    return () => { window.clearTimeout(timeout); controller.abort("cleanup"); };
  }, [attempt]);

  return <section className="rounded-2xl border border-violet-200 bg-white p-5 shadow-sm" aria-label="Backend status">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div aria-live="polite">
        <p className="text-sm font-semibold text-violet-800">Backend connection</p>
        <p className="mt-1 text-sm text-slate-600">{state === "loading" ? "Checking connection…" : state === "online" ? `Connected · ${health?.service} ${health?.version}` : "Unavailable. Start the API and retry."}</p>
        {state === "online" && <p className="mt-1 text-sm text-slate-600">Database · {health?.database}</p>}
      </div>
      {state === "offline" && <button className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white" onClick={() => { setState("loading"); setAttempt((n) => n + 1); }}>Retry</button>}
    </div>
  </section>;
}
