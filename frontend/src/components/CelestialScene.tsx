"use client";

import { useId, useRef, type PointerEvent } from "react";

export function CelestialScene({ compact = false }: { compact?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const scene = useRef<SVGSVGElement>(null);
  function move(e: PointerEvent<SVGSVGElement>) {
    if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    scene.current?.style.setProperty("--parallax-x", `${(e.clientX - r.left - r.width / 2) / 35}px`);
    scene.current?.style.setProperty("--parallax-y", `${(e.clientY - r.top - r.height / 2) / 35}px`);
  }
  function reset() {
    scene.current?.style.setProperty("--parallax-x", "0px");
    scene.current?.style.setProperty("--parallax-y", "0px");
  }
  const paint = (name: string) => `url(#${id}-${name})`;
  return <svg ref={scene} className={`pastel-scene ${compact ? "scene-compact" : ""}`} viewBox="0 0 560 390"
    onPointerMove={move} onPointerLeave={reset} aria-hidden="true">
    <defs>
      <radialGradient id={`${id}-planet`} cx="30%" cy="20%" r="84%">
        <stop stopColor="#fff0cf"/><stop offset=".32" stopColor="#f6b5c8"/>
        <stop offset=".68" stopColor="#bb9ae5"/><stop offset="1" stopColor="#7966b5"/>
      </radialGradient>
      <radialGradient id={`${id}-blueplanet`} cx="30%" cy="20%" r="84%">
        <stop stopColor="#e8f7ff"/><stop offset=".35" stopColor="#acd9ed"/>
        <stop offset=".72" stopColor="#9caee3"/><stop offset="1" stopColor="#777fc1"/>
      </radialGradient>
      <linearGradient id={`${id}-ring`} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#c1b7f2"/><stop offset=".35" stopColor="#fff2d6"/>
        <stop offset=".6" stopColor="#f5bbd1"/><stop offset="1" stopColor="#a997df"/>
      </linearGradient>
      <radialGradient id={`${id}-moon`} cx="28%" cy="22%" r="78%">
        <stop stopColor="#fff6dc"/><stop offset=".55" stopColor="#f5d993"/><stop offset="1" stopColor="#d2a66e"/>
      </radialGradient>
      <clipPath id={`${id}-clip`}><circle cx="282" cy="181" r="102"/></clipPath>
    </defs>
    <g className="scene-stars" fill="#b399e1" stroke="#9278c2" strokeWidth="1.5">
      <path d="M94 65l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>
      <path d="M450 232l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z"/>
      <path d="M164 292l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>
      <circle cx="132" cy="115" r="2.5"/><circle cx="415" cy="95" r="2.5"/>
      <circle cx="377" cy="303" r="2"/><circle cx="67" cy="218" r="2"/>
    </g>
    <g fill="none" stroke="#aa9bd1" strokeWidth="1.4" strokeLinecap="round" opacity=".8">
      <path d="M46 140l24 15 23-9 18 20 19-8" strokeDasharray="3 4"/>
      {[ [46,140],[70,155],[93,146],[111,166],[130,158] ].map(([x,y]) => <circle key={x} cx={x} cy={y} r="3" fill="#fff5d9"/>)}
    </g>
    <g className="scene-world">
      {!compact && <g transform="rotate(-18 282 181)" fill="none">
        <ellipse cx="282" cy="181" rx="173" ry="42" stroke={paint("ring")} strokeWidth="19"/>
        <ellipse cx="282" cy="181" rx="180" ry="48" stroke="#a393d1" strokeWidth="2"/>
        <ellipse cx="282" cy="181" rx="158" ry="35" stroke="#fff0d4" strokeWidth="3"/>
      </g>}
      <circle cx="282" cy="181" r="102" fill={paint(compact ? "blueplanet" : "planet")} stroke="#b49ad8" strokeWidth="1.5"/>
      <g clipPath={paint("clip")}><g className="scene-bands" fill="none" transform="rotate(-12 282 181)">
        <path d="M164 129Q258 158 398 118 M163 148Q275 177 402 136" stroke={compact ? "#e5f8ff" : "#fff2d9"} strokeWidth="11" opacity=".5"/>
        <path d="M159 177Q264 205 404 164 M161 216Q270 245 404 204" stroke="#a986d6" strokeWidth="12" opacity=".4"/>
        <path d="M163 194Q270 220 401 181 M174 240Q280 263 396 224" stroke={compact ? "#c3ecf5" : "#f9c6d8"} strokeWidth="5" opacity=".7"/>
      </g></g>
      {!compact && <g transform="rotate(-18 282 181)" fill="none" strokeLinecap="round">
        <path d="M109 181 A173 42 0 0 0 455 181" stroke={paint("ring")} strokeWidth="19"/>
        <path d="M102 181 A180 48 0 0 0 462 181" stroke="#a393d1" strokeWidth="2"/>
        <path d="M124 181 A158 35 0 0 0 440 181" stroke="#fff1db" strokeWidth="3"/>
      </g>}
    </g>
    <g className="scene-small-moon">
      <circle cx="424" cy="287" r="28" fill={paint("moon")} stroke="#d3b47f" strokeWidth="1.2"/>
      <circle cx="413" cy="275" r="5" fill="#d6ab75" opacity=".45"/>
      <circle cx="435" cy="296" r="6" fill="#d6ab75" opacity=".4"/>
      <path d="M415 288q3 5 6 0m5 0q3 5 6 0m-12 6q4 4 8 0" stroke="#927052" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
    </g>
    <g className="scene-cloud" fill="#fffaf6" stroke="#d9cbe9" strokeWidth="1.5">
      <path d="M61 282q-12-1-12-11 0-12 13-14 3-17 20-17 17 0 22 16 17-2 21 12 5 14-14 14z"/>
      <path d="M79 272q3 3 6 0m9 0q3 3 6 0" fill="none" stroke="#b099ba" strokeLinecap="round"/>
    </g>
    <g className="scene-comet" transform="translate(455 57) rotate(22)">
      <path d="M-36 5Q-8-9 4-2M-27 11Q-8 1 4 2" stroke="#c0a8e6" strokeWidth="2" fill="none" strokeLinecap="round"/>
      <path d="M9-12l3.5 8 8.5 2.5-7.5 5 .2 9-7-5-8 3 2.5-8-5-7 9 .5z" fill="#ffe3a4" stroke="#d0a46e" strokeWidth="1.2"/>
    </g>
  </svg>;
}

export function CelestialDoodle({ kind = "sparkle" }: { kind?: "sparkle" | "moon" | "planet" | "orbit" | "atom" | "galaxy" | "hole" }) {
  return <svg className="celestial-doodle" viewBox="0 0 100 80" fill="none" aria-hidden="true">
    {kind === "moon" ? <path d="M61 9a30 30 0 1 0 26 45A27 27 0 0 1 61 9z" fill="#ffe1a1" stroke="#c39b69" strokeWidth="1.5"/> :
      kind === "planet" ? <><circle cx="50" cy="39" r="22" fill="#efb6d3" stroke="#b18aca"/><ellipse cx="50" cy="39" rx="35" ry="8" transform="rotate(-20 50 39)" stroke="#ab91d5" strokeWidth="5"/></> :
      kind === "atom" ? <><circle cx="50" cy="40" r="7" fill="#e9a8c6"/>{[0,60,120].map(a => <ellipse key={a} cx="50" cy="40" rx="31" ry="11" transform={`rotate(${a} 50 40)`} stroke="#967bc9" strokeWidth="1.7"/>)}</> :
      kind === "hole" ? <><ellipse cx="50" cy="40" rx="34" ry="16" fill="#e5a5c8"/><ellipse cx="50" cy="40" rx="21" ry="11" fill="#605382"/><ellipse cx="50" cy="40" rx="29" ry="14" stroke="#b694e0" strokeWidth="2"/></> :
      kind === "galaxy" || kind === "orbit" ? <><ellipse cx="50" cy="40" rx="32" ry="15" transform="rotate(-23 50 40)" fill="#e1cbf6"/><path d="M20 48Q46 12 77 31Q89 46 56 54Q31 62 32 45Q34 30 56 30" stroke="#a488d0" strokeWidth="2"/><circle cx="50" cy="40" r="6" fill="#fff1c4"/></> :
      <><path d="M50 10l6 19 19 6-19 6-6 19-6-19-19-6 19-6z" fill="#ffe5ad" stroke="#c99d75" strokeWidth="1.5"/><path d="M20 13l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" fill="#c8b4ee"/></>}
    <path d="M84 12l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#c0a7ea"/>
    <circle cx="16" cy="61" r="2" fill="#d5aad6"/>
  </svg>;
}

export function SpaceBot() {
  return <svg className="space-bot" viewBox="0 0 120 110" aria-hidden="true">
    <ellipse cx="60" cy="99" rx="29" ry="5" fill="#d6caec"/>
    <g className="bot-float" stroke="#8c78ae" strokeWidth="2" strokeLinejoin="round">
      <path d="M60 25V15" fill="none"/><circle cx="60" cy="12" r="5" fill="#f5c980"/>
      <path d="M27 53q-15 1-13 16 2 8 14 4m65-20q15 1 13 16-2 8-14 4" fill="#bdb4eb"/>
      <rect x="24" y="27" width="72" height="57" rx="23" fill="#e3d9fa"/>
      <rect x="33" y="36" width="54" height="35" rx="15" fill="#fff9f4"/>
      <circle cx="47" cy="50" r="3.5" fill="#675783"/><circle cx="73" cy="50" r="3.5" fill="#675783"/>
      <path d="M54 56q6 7 12 0" fill="none" strokeLinecap="round"/>
      <ellipse cx="41" cy="58" rx="5" ry="3" fill="#f5b6cf" stroke="none"/>
      <ellipse cx="79" cy="58" rx="5" ry="3" fill="#f5b6cf" stroke="none"/>
      <path d="M42 83q18 12 36 0" fill="#b6dcca"/>
    </g>
  </svg>;
}
