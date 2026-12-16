import logo from '../design/logo.json';

/* The mark: "Ao" written in one pen line, like a note in a notebook: up the
   A, down, round into the O, and back across as the A's crossbar. None of
   the usual admissions clichés (caps, crests, shields). Two-tone: the A is
   white and the O is highlighter yellow.

   It sits on the ink `.logo-tile` (styles/notebook.css), which every usage
   sizes at twice `size`, so the mark fills the tile. The geometry lives in
   design/logo.json, shared with the favicon and the brand images
   (`npm run brand`). */
type Fill = keyof typeof logo.colors;

export default function LogoMark({ size = 20 }: { size?: number }) {
  const px = size * 2;
  return (
    <svg width={px} height={px} viewBox={logo.viewBox} aria-hidden="true" focusable="false" className="block">
      {logo.layers.map((l, i) => (
        <path key={`${l.fill}${i}`} d={l.d} fill={logo.colors[l.fill as Fill]} />
      ))}
    </svg>
  );
}
