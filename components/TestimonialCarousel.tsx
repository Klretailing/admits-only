import { useState, useEffect, useRef, useCallback } from 'react';

/* Pastel tones for the avatars and quote marks, in turn. */
const TONES = ['mint', 'sky', 'lavender', 'butter', 'peach', 'blush'] as const;

interface Testimonial {
  quote: string;
  name: string;
  role: string;
  /** Only an outcome this person actually had. Admission tags were removed
      (Nov 2026) until each is matched to the right family. */
  highlight?: string;
}

const testimonials: Testimonial[] = [
  {
    quote: 'The mentorship plan felt like a premium concierge service. My daughter gained confidence and a standout portfolio that got her into her dream school.',
    name: 'Jasmine R.',
    role: 'Parent, Bay Area',
  },
  {
    quote: 'Their hybrid model blends rigorous instruction with genuine community. It is the future of supplemental education and we saw results within weeks.',
    name: 'Dr. Malik S.',
    role: 'School Administrator',
    highlight: 'Partner School',
  },
  {
    quote: 'The research lab and storytelling workshops made me feel prepared for both college applications and real leadership opportunities beyond the classroom.',
    name: 'Elena T.',
    role: 'Student, Grade 11',
  },
  {
    quote: 'We explored three consulting services before finding AdmitsOnly. The difference was night and day — they truly understood our son as an individual.',
    name: 'Robert & Lisa K.',
    role: 'Parents, New York',
  },
  {
    quote: 'The SAT prep wasn\'t just drilling questions. They taught me how to think about problems differently. My score jumped 210 points in three months.',
    name: 'Marcus W.',
    role: 'Student, Grade 12',
    highlight: '1560 SAT Score',
  },
  {
    quote: 'As a single mom, I worried I couldn\'t give my daughter the same advantages. AdmitsOnly leveled the playing field completely.',
    name: 'Patricia D.',
    role: 'Parent, Chicago',
  },
];

export default function TestimonialCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);

  // Desktop shows three at a time, so the last full view starts at length - 3;
  // stepping further left one or two blank slots.
  const totalSlides = isMobile ? testimonials.length : Math.max(1, testimonials.length - 2);
  useEffect(() => { if (activeIndex >= totalSlides) setActiveIndex(0); }, [activeIndex, totalSlides]);

  // Track screen size for responsive carousel math
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Auto-advance
  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, 4500);
    return () => clearInterval(timer);
  }, [isPaused, totalSlides]);

  // On mobile: each card is 100% width, move 100% per slide
  // On desktop: each card is 33.33% width, move 33.33% per slide
  const slidePercent = isMobile ? 100 : 100 / 3;

  // Touch/swipe support for mobile
  const touchStartX = useRef(0);
  const touchEndX = useRef(0);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    setIsPaused(true);
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    touchEndX.current = e.changedTouches[0].clientX;
    const diff = touchStartX.current - touchEndX.current;
    if (Math.abs(diff) > 50) {
      if (diff > 0) {
        setActiveIndex((prev) => (prev + 1) % totalSlides);
      } else {
        setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
      }
    }
    setIsPaused(false);
  }, [totalSlides]);

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Cards track */}
      <div
        className="overflow-hidden -my-8 py-8"
        ref={trackRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          data-moves="slides"
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${activeIndex * slidePercent}%)` }}
        >
          {testimonials.map((t, i) => (
            <div
              key={i}
              className="w-full md:w-1/3 flex-shrink-0 px-3"
            >
              <div className={`h-full rounded-[24px] border bg-card p-7 transition-all duration-300 motion-reduce:transition-none ${
                i === activeIndex
                  ? 'border-ink/[0.12] home-window'
                  : 'border-ink/[0.06] opacity-75'
              }`}>
                {/* Highlight tag */}
                {t.highlight && (
                  <span className="home-tint tone-butter inline-block mb-4 px-3 py-1 rounded-full text-xs font-semibold text-primary">
                    {t.highlight}
                  </span>
                )}

                {/* Quote icon */}
                <svg className="w-7 h-7 mb-3" style={{ color: `rgb(var(--hl-${TONES[i % TONES.length]}))` }} viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11 7.05V4a1 1 0 00-1-1H4a1 1 0 00-1 1v6a1 1 0 001 1h3a3 3 0 01-3 3v2a5 5 0 005-5V7.05h2zm10 0V4a1 1 0 00-1-1h-6a1 1 0 00-1 1v6a1 1 0 001 1h3a3 3 0 01-3 3v2a5 5 0 005-5V7.05h2z" />
                </svg>

                <p className="text-slate-600 leading-relaxed text-sm">&ldquo;{t.quote}&rdquo;</p>

                <div className="mt-6 flex items-center gap-3">
                  <div className={`home-tile tone-${TONES[i % TONES.length]} w-10 h-10 rounded-full font-bold text-sm`}>
                    {t.name[0]}
                  </div>
                  <div>
                    <p className="font-semibold text-primary text-sm">{t.name}</p>
                    <p className="text-xs text-slate-400">{t.role}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dots + arrows */}
      <div data-moves="slides" className="mt-8 flex items-center justify-center gap-6">
        <button
          onClick={() => setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides)}
          className="w-10 h-10 rounded-full border border-ink/15 bg-card flex items-center justify-center hover:border-ink/40 transition-colors"
          aria-label="Previous testimonial"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <div className="flex gap-2">
          {testimonials.map((_, i) => (
            <button
              key={i}
              onClick={() => setActiveIndex(i)}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === activeIndex ? 'w-8 bg-[rgb(var(--ink))]' : 'w-2 bg-ink/15 hover:bg-ink/30'
              }`}
              aria-label={`Go to testimonial ${i + 1}`}
            />
          ))}
        </div>

        <button
          onClick={() => setActiveIndex((prev) => (prev + 1) % totalSlides)}
          className="w-10 h-10 rounded-full border border-ink/15 bg-card flex items-center justify-center hover:border-ink/40 transition-colors"
          aria-label="Next testimonial"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
}
