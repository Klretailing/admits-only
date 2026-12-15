import logo from '../design/logo.json';

/* The mark: an admit ticket in highlighter yellow, tilted, with a
   perforation and a heavy A. A nod to the "Admit One" stub in the name,
   with none of the usual admissions clichés (caps, crests, shields).

   It sits on the ink `.logo-tile` (styles/notebook.css), which every usage
   sizes at twice `size`, so the ticket fills the tile. The geometry lives in
   design/logo.json, shared with the favicon and the brand images
   (`npm run brand`). */
export default function LogoMark({ size = 20 }: { size?: number }) {
  const px = size * 2;
  const p = logo.perforation;
  return (
    <svg width={px} height={px} viewBox={logo.viewBox} aria-hidden="true" focusable="false" className="block">
      <g transform={`rotate(${logo.rotate} 200 200)`}>
        <path d={logo.ticket} fill={logo.colors.ticket} />
        <line x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} stroke={logo.colors.ink}
          strokeWidth={p.width} strokeLinecap="round" strokeDasharray={p.dash} />
        <path d={logo.letter} fill={logo.colors.ink} />
      </g>
    </svg>
  );
}
