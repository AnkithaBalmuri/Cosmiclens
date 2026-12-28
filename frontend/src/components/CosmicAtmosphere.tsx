"use client";

import { useEffect, useRef } from "react";

// The layers share a single fixed viewport and never intercept input.
export function CosmicAtmosphere() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const enabled = window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    let x = 0;
    let y = 0;
    function move(e: PointerEvent) {
      if (!enabled.matches || e.pointerType !== "mouse") return;
      x = (e.clientX / window.innerWidth - .5) * 10;
      y = (e.clientY / window.innerHeight - .5) * 10;
      if (!frame) frame = window.requestAnimationFrame(() => {
        layer.current?.style.setProperty("--depth-x", `${x}px`);
        layer.current?.style.setProperty("--depth-y", `${y}px`);
        frame = 0;
      });
    }
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); window.cancelAnimationFrame(frame); };
  }, []);
  return <div ref={layer} className="cosmic-atmosphere" aria-hidden="true">
    <svg className="atmosphere-distant" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
      {Array.from({ length: 160 }, (_, i) => <circle key={i} cx={(i * 173 + 29) % 1200}
        cy={(i * 137 + 17) % 800} r={i % 7 === 0 ? 1.7 : .75}
        fill={i % 3 ? "#957ab8" : "#c68fab"}/>)}
    </svg>
    <svg className="atmosphere-near" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
      <g fill="#b298da" stroke="#9b81bf" strokeWidth="1">
        {[ [90,180], [415,75], [810,210], [1080,550], [260,650] ].map(([x,y]) =>
          <path key={x} d={`M${x} ${y-7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`}/>)}
      </g>
      <g fill="none" stroke="#ab95d2" strokeWidth="1.2" opacity=".65">
        <path d="M930 90l29 19 25-13 21 25 31-6" strokeDasharray="3 4"/>
        {[ [930,90], [959,109], [984,96], [1005,121], [1036,115] ].map(([x,y]) =>
          <circle key={x} cx={x} cy={y} r="2.5" fill="#f8e5c2"/>)}
      </g>
    </svg>
    <svg className="atmosphere-drift" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
      <g className="atmosphere-rock" transform="translate(1060 300)">
        <path d="M-9 -3l5-8 10 2 6 8-4 8-11 2-7-6z" fill="#bba8d6" stroke="#9883b5"/>
        <path d="M-4 -7l7 1 3 5-7 3z" fill="#d8c9e6"/>
      </g>
      <g className="atmosphere-comet">
        <path d="M-45 18Q-14 0 0 0 M-33 22L0 3" stroke="#b9a1d9" strokeWidth="2" fill="none" strokeLinecap="round"/>
        <circle r="4" fill="#eac898"/>
      </g>
    </svg>
  </div>;
}
