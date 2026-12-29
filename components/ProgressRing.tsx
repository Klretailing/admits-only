/** A progress ring with its number inside.
 *
 *  Ring and number are one drawing on one 40×40 grid, so they can only grow
 *  and shrink together. The number used to be a separate label laid over a
 *  fixed-size circle: anything that made the page's text bigger (a browser's
 *  minimum text size, for one) enlarged the number, left the ring alone, and
 *  the two collided. Keep the number inside the <svg>.
 *
 *  Size comes from the className. Inside a `.ring-row`, `.ring-fit` sizes the
 *  ring from the width of that row, so it follows its card. */
export default function ProgressRing({ value, text, caption, stroke = 3.4, color = 'rgb(var(--ink) / 0.62)', className = 'ring-fit', label }: {
  value: number;
  /** What to write inside. Defaults to the percentage; '' leaves it empty. */
  text?: string;
  /** A small second line under the number. */
  caption?: string;
  stroke?: number;
  color?: string;
  className?: string;
  /** For screen readers, e.g. "3 of 5 tasks done". */
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value || 0)));
  const r = (40 - stroke) / 2;
  const shown = text ?? `${pct}%`;
  // The largest size at which this many characters clear the ring.
  const size = caption ? 10 : shown.length > 3 ? 10 : 11.5;
  return (
    <svg viewBox="0 0 40 40" role="img" aria-label={label || `${pct}%`} className={`block flex-shrink-0 ${className}`}>
      <circle cx="20" cy="20" r={r} fill="none" stroke="rgb(var(--ink) / 0.11)" strokeWidth={stroke} />
      {/* Drawn from 12 o'clock, so nothing needs rotating. */}
      {pct > 0 && (
        <path
          d={`M20 ${20 - r} a${r} ${r} 0 1 1 0 ${2 * r} a${r} ${r} 0 1 1 0 ${-2 * r}`}
          fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          pathLength={100} strokeDasharray={`${pct} 100`}
          style={{ transition: 'stroke-dasharray 0.5s ease' }}
        />
      )}
      {shown && (
        <text x="20" y={caption ? 21.4 : 20 + size * 0.36} textAnchor="middle" fontSize={size} fontWeight={700} fill="rgb(var(--ink))" className={`tabular-nums${caption ? ' font-display' : ''}`}>{shown}</text>
      )}
      {caption && (
        <text x="20" y="27" textAnchor="middle" fontSize={3.5} fontWeight={700} letterSpacing={0.25} fill="rgb(var(--ink) / 0.72)">{caption.toUpperCase()}</text>
      )}
    </svg>
  );
}
