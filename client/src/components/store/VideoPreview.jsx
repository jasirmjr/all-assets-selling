import { Film } from 'lucide-react';
import { embedUrl } from '../../lib/video';

/**
 * Plays a product's preview video automatically (muted, looping).
 * Works with YouTube / Vimeo / Google Drive links and uploaded mp4s.
 * background = no controls, for product cards.
 */
export default function VideoPreview({ src, title, background = false, className = '' }) {
  const embed = embedUrl(src, { autoplay: true, background });
  const box = `aspect-video w-full overflow-hidden bg-brand-900 ${className}`;

  if (embed) {
    return (
      <div className={box}>
        <iframe
          src={embed}
          title={title}
          // Scaled up slightly on cards so YouTube's title bar and edges are cropped out
          className={`h-full w-full ${background ? 'pointer-events-none scale-[1.35]' : ''}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          loading="lazy"
        />
      </div>
    );
  }
  if (src) {
    return (
      <div className={box}>
        <video
          src={src}
          className="h-full w-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          controls={!background}
          preload="auto"
        />
      </div>
    );
  }
  return (
    <div className={`${box} grid place-items-center text-brand-300`}>
      <span className="flex flex-col items-center gap-2 text-sm">
        <Film size={26} strokeWidth={1.5} /> No preview video
      </span>
    </div>
  );
}
