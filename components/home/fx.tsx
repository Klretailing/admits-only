import { useEffect, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent, type CSSProperties } from 'react';

/* Small motion helpers for the homepage (styles/home.css has the CSS).

   Two promises: nothing that is already on screen, or on a page without
   JavaScript, is ever hidden waiting to animate; and with reduced motion
   turned on, everything simply appears. */

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Calls `onEnter` once, the first time the element comes near the screen. */
export function useOnceInView<T extends Element>(onEnter: () => void, rootMargin = '0px') {
  const ref = useRef<T>(null);
  const cb = useRef(onEnter);
  cb.current = onEnter;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) { cb.current(); return; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { io.disconnect(); cb.current(); }
    }, { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);
  return ref;
}

/** Fades and lifts its children in when they scroll into view. Anything
    already visible when the page loads is left alone. */
export function Reveal({ children, delay = 0, className = '', style }: {
  children: ReactNode; delay?: number; className?: string; style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || !('IntersectionObserver' in window)) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    setHidden(true);
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setHidden(false); io.disconnect(); }
    }, { rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${className}`} data-hidden={hidden ? '' : undefined}
      style={{ ...style, transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** A number that counts up from zero when it first comes into view. The
    final value is what the server renders and what screen readers hear. */
export function CountUp({ value, duration = 1300 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState(value);
  const raf = useRef(0);
  const ref = useOnceInView<HTMLSpanElement>(() => {
    if (prefersReducedMotion() || value === 0) return;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    setShown(0);
    raf.current = requestAnimationFrame(tick);
  });
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return (
    <span ref={ref} className="tabular-nums">
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}

/** Tweens a number to each new value it is given (the essay demo's dials). */
export function useTween(target: number, duration = 700) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (prefersReducedMotion()) { setV(target); from.current = target; return; }
    const start = from.current;
    const t0 = performance.now();
    let id = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const next = start + (target - start) * (1 - Math.pow(1 - p, 3));
      setV(next);
      from.current = next;
      if (p < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [target, duration]);
  return Math.round(v);
}

/** Pointer handler for `.home-spot` cards: the highlight follows the pointer. */
export function spotlight(e: ReactPointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
}

/** Arrow-key movement for a row of tabs (left/right and up/down, Home, End). */
export function tabKeys(e: ReactKeyboardEvent, index: number, count: number, select: (i: number) => void) {
  const keys: Record<string, number> = {
    ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: count - 1,
  };
  if (!(e.key in keys)) return;
  e.preventDefault();
  const next = (keys[e.key] + count) % count;
  select(next);
  const tabs = (e.currentTarget.parentElement?.querySelectorAll('[role="tab"]') ?? []) as NodeListOf<HTMLElement>;
  tabs[next]?.focus();
}
