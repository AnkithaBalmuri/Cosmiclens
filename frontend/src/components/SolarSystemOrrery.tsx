"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";

// Approximate orbital periods in Earth days. Distances and sizes in the view
// are deliberately compressed so the inner planets remain visible.
const planets = [
  { name: "Mercury", days: 88, color: "#b7a798", light: "#eee1cf", size: 7, note: "The smallest planet and the closest to the Sun." },
  { name: "Venus", days: 225, color: "#d59b65", light: "#ffe2a4", size: 10, note: "A hot rocky world wrapped in thick clouds." },
  { name: "Earth", days: 365, color: "#497fb6", light: "#a1e0df", size: 11, note: "Our ocean-covered home, with a single natural moon." },
  { name: "Mars", days: 687, color: "#b65f45", light: "#f4ad82", size: 9, note: "A rocky world with volcanoes, canyons and polar ice." },
  { name: "Jupiter", days: 4333, color: "#bd846b", light: "#ffe1b8", size: 19, note: "A giant planet with colourful cloud bands and the Great Red Spot." },
  { name: "Saturn", days: 10759, color: "#bc9765", light: "#f8e3ad", size: 17, note: "A gas giant surrounded by bright rings of ice and rock." },
  { name: "Uranus", days: 30687, color: "#70a9bb", light: "#c7f1ed", size: 14, note: "An ice giant whose rotation axis is tilted dramatically." },
  { name: "Neptune", days: 60190, color: "#526bb5", light: "#a9c5ff", size: 14, note: "A distant ice giant with powerful atmospheric winds." }
];
const radii = [6, 10, 14, 18, 28, 34, 41, 47];
const durations = [9, 15, 21, 28, 45, 58, 74, 92];

export function SolarSystemOrrery() {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPlaying(!preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  const [selected, setSelected] = useState(2);
  const planet = planets[selected];
  return <section className="orrery panel" aria-label="Interactive solar system">
    <div className="orrery-stage" aria-hidden="true">
      <div className="orrery-plane">
        {planets.map((p, i) => <div key={p.name} className={`orrery-orbit ${i === selected ? "orbit-selected" : ""}`}
          style={{ "--radius": `${radii[i]}%`, "--period": `${durations[i]}s`, "--phase": `${i * -43}deg`,
            "--planet-size": `${p.size}px`, "--planet-light": p.light, "--planet-color": p.color,
            animationPlayState: playing ? "running" : "paused" } as CSSProperties}>
          <span className={`orrery-planet ${p.name === "Saturn" ? "saturn" : ""}`}/>
        </div>)}
        <div className="orrery-belt" style={{ animationPlayState: playing ? "running" : "paused" }}>{Array.from({ length: 65 }, (_, i) =>
          <i key={i} style={{ "--angle": `${i * 137.508}deg`, "--spread": 1 + (i % 7) * .018 } as CSSProperties}/>)}</div>
        <span className="orrery-sun"/>
      </div>
    </div>
    <div className="orrery-info stack">
      <span className="pill">Interactive atlas</span><h2>Solar system explorer</h2>
      <p>Explore the eight planets and their paths around the Sun.</p>
      <div className="orrery-choices" aria-label="Select a planet">{planets.map((p, i) =>
        <button type="button" key={p.name} aria-pressed={selected === i} onClick={() => setSelected(i)}>{p.name}</button>)}</div>
      <div className="orrery-fact" aria-live="polite"><strong>{planet.name}</strong>
        <p>{planet.note}</p><small>Orbital period · approximately {planet.days.toLocaleString("en-US")} Earth days</small></div>
      <div className="button-row"><button className="secondary-button" onClick={() => setPlaying(!playing)}>
        {playing ? "Pause motion" : "Play motion"}</button>
        {(planet.name === "Earth" || planet.name === "Jupiter" || planet.name === "Saturn") &&
          <Link className="text-button" href={`/dashboard/explore/${planet.name.toLowerCase()}`}>Read planet guide →</Link>}
      </div>
      <small className="muted">Illustrative orbits. Sizes, distances and speeds are compressed; positions are not current ephemerides.</small>
    </div>
  </section>;
}
