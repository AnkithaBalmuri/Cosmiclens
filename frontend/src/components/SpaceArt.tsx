export function SpaceArt() {
  return <svg className="space-art" viewBox="0 0 600 440" aria-hidden="true" fill="none">
    <defs>
      <radialGradient id="planet" cx="28%" cy="22%" r="78%"><stop stopColor="#c8bcff"/><stop offset=".3" stopColor="#806be2"/><stop offset=".7" stopColor="#392a91"/><stop offset="1" stopColor="#101235"/></radialGradient>
      <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#5fbcff" stopOpacity=".15"/><stop offset=".5" stopColor="#e6caff"/><stop offset="1" stopColor="#7465e8" stopOpacity=".25"/></linearGradient>
      <clipPath id="planet-clip"><circle cx="330" cy="211" r="118"/></clipPath>
    </defs>
    <g opacity=".65" stroke="#8886e9" strokeWidth="1"><ellipse cx="310" cy="220" rx="269" ry="103" transform="rotate(-23 310 220)" strokeDasharray="3 7"/><ellipse cx="310" cy="220" rx="230" ry="82" transform="rotate(-23 310 220)"/></g>
    <ellipse cx="330" cy="218" rx="205" ry="52" transform="rotate(-20 330 218)" stroke="url(#ring)" strokeWidth="13" opacity=".8"/>
    <circle cx="330" cy="211" r="118" fill="url(#planet)"/>
    <g clipPath="url(#planet-clip)" opacity=".25" stroke="#dbbfff" strokeWidth="4">
      <path d="M195 150 Q310 190 462 130 M195 175 Q315 220 467 160 M190 203 Q310 245 466 192 M196 229 Q315 267 464 220 M205 256 Q320 291 454 245 M219 282 Q325 313 443 270"/>
    </g>
    <path d="M139 287 Q300 319 515 171" stroke="url(#ring)" strokeWidth="8" strokeLinecap="round"/>
    <circle cx="108" cy="110" r="20" fill="#8276e6"/><circle cx="102" cy="103" r="12" fill="#b4a7ff" opacity=".5"/>
    <circle cx="515" cy="287" r="10" fill="#7fd9f3"/>
    <g stroke="#ded6ff" strokeWidth="2" strokeLinecap="round"><path d="M475 72v20m-10-10h20 M150 328v16m-8-8h16 M535 135v12m-6-6h12"/></g>
    <g fill="#d9d5ff"><circle cx="172" cy="69" r="2"/><circle cx="57" cy="222" r="2"/><circle cx="446" cy="354" r="2"/><circle cx="570" cy="205" r="2"/><circle cx="240" cy="367" r="2"/></g>
  </svg>;
}

export function Starfield() {
  return <div className="starfield" aria-hidden="true" />;
}
