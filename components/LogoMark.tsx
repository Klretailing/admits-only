import logo from '../design/logo.json';

/* The mark: an A cut with a keyhole, with a highlighter-yellow O sitting in
   the keyhole. A and O for AdmitsOnly, and a keyhole for a way in, with none
   of the usual admissions clichés (caps, crests, shields).

   It sits on the ink `.logo-tile` (styles/notebook.css), which every usage
   sizes at twice `size`, so the mark fills the tile. The geometry lives in
   design/logo.json, shared with the favicon and the brand images
   (`npm run brand`). */
type Fill = keyof typeof logo.colors;

export default function LogoMark({ size = 20 }: { size?: number }) {
  const px = size * 2;
  return (
    <svg width={px} height={px} viewBox={logo.viewBox} aria-hidden="true" focusable="false" className="block">
      {logo.layers.map((l) => (
        <path key={l.fill} d={l.d} fill={logo.colors[l.fill as Fill]} />
      ))}
    </svg>
  );
}
