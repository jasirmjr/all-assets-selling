import { useEffect, useRef, useState } from 'react';
import { useFetch } from '../../hooks/useFetch';

// Number cards above the store footer ("100+ Happy customers"). Set by the admin.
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
  const cols = { 1: 'sm:grid-cols-1', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' }[counters.length] || 'sm:grid-cols-2 lg:grid-cols-4';

  return (
    <section ref={ref} aria-label="EditProKit in numbers" className={className}>
      <div className={`mx-auto grid max-w-5xl grid-cols-1 gap-3 sm:gap-4 ${cols}`}>
        {counters.map((c) => (
          <div key={c.id} className="glass rounded-2xl px-5 py-6 text-center">
            <p className="num font-numbers text-4xl font-extrabold tracking-tight text-white tabular-nums sm:text-5xl">
              <span className="sr-only">{`${c.prefix || ''}${fmt.format(c.value)}${c.suffix || ''}`}</span>
              <span aria-hidden="true">
                {c.prefix}
                {fmt.format(Math.round(c.value * easeOut(progress)))}
                <span className="text-violet-300">{c.suffix}</span>
              </span>
            </p>
            <p className="mt-2 text-sm font-medium text-violet-200/75">{c.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
