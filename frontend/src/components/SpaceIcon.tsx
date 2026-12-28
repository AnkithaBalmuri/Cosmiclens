const paths = {
  overview: "M3 10 12 3l9 7v10h-6v-6H9v6H3z",
  explore: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M16 8l-3 5-5 3 3-5z",
  upload: "M12 16V3m-5 5 5-5 5 5 M4 15v6h16v-6",
  discoveries: "M3 5h18v14H3z M3 15l5-5 4 4 3-3 6 6 M16 8h.01",
  assistant: "M4 4h16v12H9l-5 4z M8 9h8 M8 12h5",
  knowledge: "M3 5c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2z M12 7v14",
  research: "M6 2h9l4 4v16H6z M15 2v5h4 M9 12h7 M9 16h7",
  profile: "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4 21c0-5 3-8 8-8s8 3 8 8",
  search: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M15 15l6 6",
  spark: "M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  arrow: "M4 12h15 M13 6l6 6-6 6",
  theory: "M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10",
  updates: "M4 4h16v16H4z M7 8h10 M7 12h10 M7 16h6",
} as const;

export type SpaceIconName = keyof typeof paths;
export function SpaceIcon({ name, size = 22 }: { name: SpaceIconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function Brand() {
  return <span className="brand"><span className="brand-mark"><SpaceIcon name="spark" size={24}/></span><span>Cosmic<span className="brand-light">Lens</span></span></span>;
}
