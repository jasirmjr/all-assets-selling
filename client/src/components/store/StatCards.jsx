import { useEffect, useRef, useState } from 'react';
import { useFetch } from '../../hooks/useFetch';

// Number rows at the top of the store ("100+  Happy customers"). Set by the admin.
// Each number counts up from 0 the first time the section scrolls into view.

const DURATION = 1800; // ms
const fmt = new Intl.NumberFormat('en-IN');
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

/** `counters` = show these (admin preview) instead of loading the live ones. */
export default function StatCards({ counters: given, className = '' }) {
  const { data } = useFetch(given ? null : '/stat-cards');
  const counters = given || data?.counters || [];
  const ref = useRef(null);
  const [progress, setProgress] = useState(0); // 0 → 1

  // Start the count-up once, when at least a third of the section is on screen
  useEffect(() => {
    const el = ref.current;
    if (!el || progress > 0) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      setProgress(1);
      return;
    }
    let frame;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const step = (t) => {
          const x = Math.min(1, (t - start) / DURATION);
          setProgress(Math.max(x, 0.0001));
          if (x < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
    // Re-run when the cards arrive (the section only exists once there are cards)
  }, [counters.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!counters.length) return null;

  // One row per number: big number on the left, a thin label on the right, a hairline between rows
  return (
    <section ref={ref} aria-label="EditProKit in numbers" className={className}>
      <ul className="divide-y divide-white/10 border-y border-white/10">
        {counters.map((c) => (
          <li key={c.id} className="flex items-center gap-4 py-2.5 sm:gap-6 sm:py-3">
            <p className="num font-numbers min-w-[5.5rem] shrink-0 text-2xl leading-none font-extralight tracking-tight text-white tabular-nums sm:min-w-[7.5rem] sm:text-3xl">
              <span className="sr-only">{`${c.prefix || ''}${fmt.format(c.value)}${c.suffix || ''}`}</span>
              <span aria-hidden="true">
                {c.prefix}
                {fmt.format(Math.round(c.value * easeOut(progress)))}
                <span className="text-violet-300">{c.suffix}</span>
              </span>
            </p>
            <p className="min-w-0 text-[11px] font-light uppercase leading-relaxed tracking-[0.14em] text-violet-100/60 sm:text-xs">{c.label}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
