"use client";

import { useId } from "react";

// Original conceptual illustrations. Each motif is drawn locally so it remains
// available even when external image services are unavailable.
export function TheoryArtwork({ slug }: { slug: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ref = (name: string) => `url(#${id}-${name})`;
  const motif = slug === "big-bang" ? "bang" : slug === "inflation" ? "inflation" :
    slug === "gravitational-waves" ? "waves" : slug === "special-relativity" ? "lightcone" :
    slug === "loop-quantum-gravity" ? "network" : slug === "m-theory" ? "membrane" :
    slug === "multiverse" ? "bubbles" : slug === "cyclic-universe" ? "cycle" :
    /star-formation|stellar-evolution|supernova/.test(slug) ? "stellar" :
    /newtonian-gravity|modified-gravity/.test(slug) ? "gravity" :
    /black-hole|hawking/.test(slug) ? "hole" : /string|m-theory|loop-quantum/.test(slug) ? "strings" :
    slug === "dark-matter" ? "matter" : slug === "dark-energy" ? "energy" :
    /wormhole/.test(slug) ? "tunnel" : /general-relativity|space-time|gravitational-waves/.test(slug) ? "curvature" :
    /quantum/.test(slug) ? "quantum" : /nebular|planetary/.test(slug) ? "disk" :
    slug === "steady-state" ? "inflation" : "galaxy";
  return <svg className="theory-artwork" viewBox="0 0 360 190" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id={`${id}-space`} x2="1" y2="1">
        <stop stopColor="#171d43"/><stop offset=".55" stopColor="#3e326c"/><stop offset="1" stopColor="#76558b"/>
      </linearGradient>
      <radialGradient id={`${id}-nebula`}>
        <stop stopColor="#fff5cf"/><stop offset=".22" stopColor="#f9adcb" stopOpacity=".95"/>
        <stop offset=".53" stopColor="#aa79e0" stopOpacity=".7"/><stop offset="1" stopColor="#7a75db" stopOpacity="0"/>
      </radialGradient>
      <radialGradient id={`${id}-glow`}>
        <stop stopColor="#e4faff"/><stop offset=".2" stopColor="#8be2ff" stopOpacity=".9"/>
        <stop offset=".58" stopColor="#8982f0" stopOpacity=".45"/><stop offset="1" stopColor="#8982f0" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={`${id}-disk`} x2="1" y2=".25">
        <stop stopColor="#8a7cf2"/><stop offset=".3" stopColor="#f6a0cb"/>
        <stop offset=".52" stopColor="#fff4be"/><stop offset=".75" stopColor="#ffbb86"/><stop offset="1" stopColor="#a78af0"/>
      </linearGradient>
      <radialGradient id={`${id}-void`}>
        <stop stopColor="#060819"/><stop offset=".8" stopColor="#10132e"/><stop offset="1" stopColor="#4d3d83"/>
      </radialGradient>
    </defs>
    <path fill={ref("space")} d="M0 0h360v190H0z"/>
    <ellipse cx="308" cy="28" rx="160" ry="75" fill={ref("nebula")} opacity=".22"/>
    {Array.from({ length: 47 }, (_, i) => <circle key={i} cx={(i * 79 + 17) % 360} cy={(i * 43 + 11) % 190}
      r={i % 9 === 0 ? 1.7 : i % 3 === 0 ? 1 : .65} fill={i % 4 === 0 ? "#ffe1b5" : "#e2e8ff"} opacity={.42 + (i % 5) * .12}/>)}
    {motif === "bang" && <g>
      <ellipse cx="178" cy="95" rx="160" ry="83" fill={ref("nebula")}/>
      <ellipse cx="181" cy="95" rx="102" ry="50" fill={ref("glow")} transform="rotate(-18 181 95)"/>
      {Array.from({ length: 25 }, (_, i) => <path key={i} d="M181 95 Q204 89 253 95"
        transform={`rotate(${i * 14.4} 181 95)`} stroke={i % 2 ? "#ffd9ae" : "#d8a4ff"} strokeWidth={i % 3 + 1} opacity=".43" fill="none"/>)}
      <circle cx="181" cy="95" r="12" fill="#fff6d7"/>
    </g>}
    {motif === "inflation" && <g fill="none">
      <ellipse cx="180" cy="95" rx="155" ry="83" fill={ref("glow")} opacity=".65"/>
      {[18, 30, 46, 65, 88, 115, 145].map((r, i) => <ellipse key={r} cx="180" cy="95" rx={r} ry={r * .52}
        stroke={i % 2 ? "#fac0db" : "#a9dfff"} strokeWidth={2.8 - i * .25} opacity={.95 - i * .09}/>)}
      <circle cx="180" cy="95" r="8" fill="#fff0cb" stroke="none"/>
    </g>}
    {motif === "hole" && <g>
      <ellipse cx="180" cy="102" rx="143" ry="45" fill={ref("nebula")} opacity=".8"/>
      <g transform="rotate(-12 180 96)">
        <ellipse cx="180" cy="96" rx="119" ry="28" fill={ref("disk")}/>
        {[25, 21, 16].map(r => <ellipse key={r} cx="180" cy="96" rx={r * 4.3} ry={r} fill="none" stroke="#fff3cd" opacity=".65"/>)}
        <circle cx="180" cy="91" r="36" fill={ref("void")} stroke="#f4c5c9" strokeWidth="2"/>
        <path d="M61 96 A119 28 0 0 0 299 96" fill="none" stroke={ref("disk")} strokeWidth="9"/>
      </g>
    </g>}
    {motif === "strings" && <g fill="none" strokeLinecap="round">
      <ellipse cx="180" cy="95" rx="140" ry="70" fill={ref("glow")} opacity=".45"/>
      {["#f6a9d4", "#9be8ee", "#ffe5a8", "#c4a4ff"].map((color, i) => <path key={color}
        d={`M30 ${63 + i * 22} C68 ${15 + i * 22} 86 ${111 + i * 22} 123 ${63 + i * 22} S178 ${15 + i * 22} 215 ${63 + i * 22} S273 ${111 + i * 22} 329 ${63 + i * 22}`}
        stroke={color} strokeWidth="3.5"/>)}
    </g>}
    {(motif === "matter" || motif === "galaxy") && <g>
      <ellipse cx="178" cy="95" rx="144" ry="67" fill={ref("glow")} opacity=".8"/>
      <g transform="rotate(-18 180 95)" fill="none">
        {[0, 1, 2, 3].map(i => <path key={i} d="M180 95 C204 71 244 73 263 90 C285 113 242 134 193 130"
          transform={`rotate(${i * 90} 180 95)`} stroke={i % 2 ? "#efb4dc" : "#a8dfff"} strokeWidth="4" opacity=".8"/>)}
        <ellipse cx="180" cy="95" rx="29" ry="12" fill="#fff0bf" stroke="none"/>
        {motif === "matter" && <><ellipse cx="180" cy="95" rx="108" ry="56" stroke="#b9a3ff" strokeDasharray="4 4"/>
          <path d="M56 88 Q180 14 305 88 M56 103 Q180 172 305 103" stroke="#a8ecff" strokeWidth="2"/></>}
      </g>
    </g>}
    {motif === "energy" && <g fill="none">
      <ellipse cx="180" cy="95" rx="115" ry="70" fill={ref("nebula")} opacity=".55"/>
      {[0, 1, 2, 3].map(i => <g key={i} transform={`translate(180 95) rotate(${i * 90 + 45})`}>
        <path d="M19 0 Q55 -8 102 0 M82 -12l20 12-20 12" stroke={i % 2 ? "#fac1dd" : "#a8e5ff"} strokeWidth="3"/>
        <path d="M36 -15 Q65 -23 86 -16" stroke="#d0b3ff" opacity=".7"/>
      </g>)}
      <circle cx="180" cy="95" r="13" fill="#ffe6ae"/>
    </g>}
    {motif === "tunnel" && <g>
      <ellipse cx="180" cy="95" rx="146" ry="77" fill={ref("glow")} opacity=".6"/>
      <path d="M22 22 Q119 28 150 76 Q180 92 210 76 Q241 28 338 22 L338 168 Q241 162 210 114 Q180 98 150 114 Q119 162 22 168Z" fill="#9475dc" opacity=".24"/>
      {[0, 1, 2, 3, 4, 5].map(i => <ellipse key={i} cx="180" cy="95" rx={15 + i * 27} ry={20 + i * 11}
        fill="none" stroke={i % 2 ? "#f3b4df" : "#a5e6ff"} strokeWidth={2.5 - i * .22} opacity=".8"/>)}
      <ellipse cx="180" cy="95" rx="13" ry="18" fill={ref("void")}/>
    </g>}
    {motif === "curvature" && <g>
      <g fill="none" stroke="#b8a7f6" strokeWidth="1.2" opacity=".78">
        {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${30 + i * 25} 34 Q${70 + i * 18} 92 ${30 + i * 25} 160`}/>)}
        {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M22 ${40 + i * 19} Q180 ${65 + i * 13} 338 ${40 + i * 19}`}/>)}
      </g>
      <circle cx="180" cy="84" r="31" fill={ref("disk")} stroke="#f8d3cb"/>
      <ellipse cx="171" cy="74" rx="13" ry="8" fill="#ffe9cb" opacity=".5"/>
    </g>}
    {motif === "quantum" && <g>
      <ellipse cx="180" cy="95" rx="142" ry="60" fill={ref("glow")} opacity=".65"/>
      {[0, 1, 2].map(i => <path key={i} d={`M20 ${78 + i * 17} Q40 ${30 + i * 17} 60 ${78 + i * 17} T100 ${78 + i * 17} T140 ${78 + i * 17} T180 ${78 + i * 17} T220 ${78 + i * 17} T260 ${78 + i * 17} T300 ${78 + i * 17} T340 ${78 + i * 17}`}
        stroke={i === 1 ? "#ffd4a4" : "#b5caff"} strokeWidth="2" fill="none" opacity=".85"/>)}
      {[72, 146, 235, 290].map((x, i) => <circle key={x} cx={x} cy={58 + (i % 2) * 65} r="5" fill="#fff0c3"/>)}
    </g>}
    {motif === "disk" && <g transform="rotate(-14 180 95)">
      <ellipse cx="180" cy="95" rx="149" ry="61" fill={ref("nebula")}/>
      {[25, 44, 65, 88, 113, 137].map((r, i) => <ellipse key={r} cx="180" cy="95" rx={r} ry={r * .32}
        fill="none" stroke={i % 2 ? "#f5b6ce" : "#a8cafa"} strokeWidth="2" opacity=".8"/>)}
      <circle cx="180" cy="95" r="15" fill="#fff0bc"/>
      <circle cx="264" cy="83" r="5" fill="#eec7ae"/><circle cx="105" cy="111" r="4" fill="#c1ddff"/>
    </g>}
    {motif === "waves" && <g fill="none" strokeWidth="2">
      {Array.from({ length: 12 }, (_, i) => <path key={i}
        d={`M16 ${40 + i * 10} Q85 ${10 + i * 12} 180 ${40 + i * 10} T344 ${40 + i * 10}`}
        stroke={i % 2 ? "#a2d8f7" : "#e5b1ef"} opacity=".8"/>)}
    </g>}
    {motif === "lightcone" && <g stroke="#a8dafa" strokeWidth="2" fill="none">
      <path d="M180 95L117 24Q180 2 243 24Z M180 95L117 166Q180 188 243 166Z" fill="#977bdd" fillOpacity=".35"/>
      <path d="M180 9v173 M70 95h220" strokeDasharray="4 4"/>
      <ellipse cx="180" cy="24" rx="63" ry="13"/><ellipse cx="180" cy="166" rx="63" ry="13"/>
      <circle cx="180" cy="95" r="5" fill="#ffe4b5" stroke="none"/>
    </g>}
    {motif === "network" && <g fill="none" stroke="#bca6f3" strokeWidth="2">
      {[0, 1, 2, 3, 4, 5].map(i => <ellipse key={i} cx="180" cy="95" rx={30 + i * 17} ry={20 + i * 8}
        transform={`rotate(${i * 24} 180 95)`} opacity=".75"/>)}
      {[70, 120, 180, 240, 290].map((x, i) => <circle key={x} cx={x} cy={95 + (i % 2 ? 22 : -18)} r="4" fill="#ffdfad"/>)}
    </g>}
    {motif === "membrane" && <g fill="none" strokeWidth="1.5">
      {[0, 1, 2].map(i => <g key={i} transform={`translate(0 ${i * 20 - 20})`} stroke={i === 1 ? "#ffd3a7" : "#b4b1ff"}>
        {Array.from({ length: 9 }, (_, j) => <path key={j} d={`M${35 + j * 23} 68q45 -28 76 0t76 0`} opacity=".7"/>)}
      </g>)}
    </g>}
    {(motif === "bubbles" || motif === "cycle") && <g>
      {(motif === "bubbles" ? [[99, 77, 36], [186, 107, 49], [271, 65, 30]] : [[90, 95, 25], [180, 95, 43], [278, 95, 28]]).map(([x,y,r], i) =>
        <g key={x}><circle cx={x} cy={y} r={r} fill={ref("glow")} stroke={i % 2 ? "#f5b4df" : "#a8d9ff"} strokeWidth="1.5"/>
          <circle cx={x - r * .3} cy={y - r * .3} r={r * .12} fill="#ffe3b7"/></g>)}
      {motif === "cycle" && <path d="M91 56Q180 3 278 54m-9-10 9 10-15 0" fill="none" stroke="#efb7df" strokeWidth="2"/>}
    </g>}
    {motif === "stellar" && <g>
      <ellipse cx="180" cy="95" rx="150" ry="72" fill={ref("nebula")} opacity=".48"/>
      {[95, 175, 260].map((x, i) => <g key={x}>
        <circle cx={x} cy={95} r={30 + i * 5} fill={ref("nebula")}/>
        <circle cx={x} cy={95} r={8 + i * 3} fill={i === 2 ? "#f5b9ff" : "#ffe5a8"}/>
      </g>)}
    </g>}
    {motif === "gravity" && <g>
      <circle cx="180" cy="95" r="58" fill={ref("glow")}/>
      {[33, 53, 78, 110].map((r, i) => <ellipse key={r} cx="180" cy="95" rx={r} ry={r * .48}
        transform="rotate(-15 180 95)" fill="none" stroke={i % 2 ? "#b8adf3" : "#f1bdd8"} strokeWidth="1.5"/>)}
      <circle cx="180" cy="95" r="18" fill={ref("disk")}/><circle cx="267" cy="71" r="6" fill="#c9e6ff"/>
    </g>}
  </svg>;
}
