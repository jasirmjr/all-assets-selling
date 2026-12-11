import { useEffect, useRef, useState } from 'react';

/**
 * Muted, looping video that only downloads once it is (nearly) on screen, and pauses when scrolled away.
 * Saves a lot of bandwidth: before, every preview on the page downloaded and played at once.
 */
export default function LazyVideo({ src, className = '', controls = false }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) return setSeen(true); // very old browsers: just load it
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          el.play?.().catch(() => {}); // autoplay can be refused (e.g. battery saver); the poster frame stays
        } else {
          el.pause?.();
        }
      },
      { rootMargin: '200px 0px' }, // start a little before it scrolls into view
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      src={seen ? src : undefined}
      className={className}
      autoPlay={seen}
      muted
      loop
      playsInline
      controls={controls}
      preload={seen ? 'auto' : 'none'}
    />
  );
}
