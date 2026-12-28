"use client";

import { useState } from "react";

const land: number[][][] = [
  [[-168,70],[-130,72],[-110,60],[-82,52],[-60,48],[-80,25],[-97,18],[-115,30],[-125,49],[-150,60]],
  [[-81,12],[-65,10],[-48,-2],[-35,-8],[-50,-30],[-69,-55],[-76,-35]],
  [[-17,36],[10,37],[33,31],[43,12],[51,10],[35,-20],[19,-35],[10,-20],[-5,5],[-17,15]],
  [[-10,36],[-10,58],[20,71],[45,65],[65,70],[100,76],[140,60],[179,65],[160,47],[140,35],[120,20],[106,1],[96,17],[78,8],[68,24],[43,12],[35,32],[22,40]],
  [[112,-11],[135,-12],[153,-26],[146,-39],[115,-35]],
  [[-52,60],[-22,70],[-35,83],[-60,80]],
];
const point = ([lon, lat]: number[]) => `${lon + 180},${90 - lat}`;

export function LocationPicker({ latitude, longitude, onChange }: {
  latitude: number | null; longitude: number | null; onChange: (lat: number, lon: number) => void;
}) {
  const [open, setOpen] = useState(false);
  return <div className="stack">
    <button type="button" className="secondary-button" onClick={() => setOpen(!open)}>{open ? "Close map" : "Pick location on map"}</button>
    {open && <><p className="muted">Select an approximate position. Fine-tune the coordinates in the fields above.</p>
      <svg className="location-map" viewBox="0 0 360 180" role="img" aria-label="World map location picker"
        onClick={e => {
          const r = e.currentTarget.getBoundingClientRect();
          onChange(Math.max(-90, Math.min(90, 90 - (e.clientY - r.top) / r.height * 180)),
            Math.max(-180, Math.min(180, (e.clientX - r.left) / r.width * 360 - 180)));
        }}>
        <rect width="360" height="180" fill="#102946"/>
        {Array.from({length: 11}, (_, i) => <path key={`x${i}`} d={`M${(i+1)*30} 0v180`} stroke="#315175" strokeWidth=".5"/>)}
        {Array.from({length: 5}, (_, i) => <path key={`y${i}`} d={`M0 ${(i+1)*30}h360`} stroke="#315175" strokeWidth=".5"/>)}
        {land.map((p, i) => <polygon key={i} points={p.map(point).join(" ")} fill="#42628a" stroke="#7fa3c9" strokeWidth=".6"/>)}
        {latitude != null && longitude != null && <circle cx={longitude + 180} cy={90 - latitude} r="3" fill="#42d9ff" stroke="white"/>}
      </svg></>}
  </div>;
}
