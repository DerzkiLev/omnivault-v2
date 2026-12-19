import { useEffect, useState } from 'react';
import { BookOpen, Film, Gamepad2, Sparkles, Tv } from 'lucide-react';
import type { MediaCategory } from '@/types/media';
import { resolvePosterUrl } from '@/utils/mediaHelpers';

interface PosterImageProps {
  src: string;
  alt: string;
  category: MediaCategory;
  className?: string;
}

const CATEGORY_ICON: Record<MediaCategory, typeof Film> = {
  movie: Film,
  series: Tv,
  anime: Sparkles,
  game: Gamepad2,
  book: BookOpen,
};

const CATEGORY_GRADIENT: Record<MediaCategory, string> = {
  movie: 'from-indigo-950 via-vault-900 to-slate-950',
  series: 'from-purple-950 via-vault-900 to-slate-950',
  anime: 'from-pink-950 via-vault-900 to-slate-950',
  game: 'from-emerald-950 via-vault-900 to-slate-950',
  book: 'from-amber-950 via-vault-900 to-slate-950',
};

export function PosterImage({ src, alt, category, className = '' }: PosterImageProps) {
  const resolvedSrc = resolvePosterUrl(src);
  const [currentSrc, setCurrentSrc] = useState(resolvedSrc);
  const [triedHeader, setTriedHeader] = useState(false);
  const [failed, setFailed] = useState(!resolvedSrc);

  useEffect(() => {
    const nextSrc = resolvePosterUrl(src);
    setCurrentSrc(nextSrc);
    setTriedHeader(false);
    setFailed(!nextSrc);
  }, [src]);

  const handleError = () => {
    if (currentSrc.includes('/library_600x900.jpg') && !triedHeader) {
      setTriedHeader(true);
      setCurrentSrc(currentSrc.replace('/library_600x900.jpg', '/header.jpg'));
      return;
    }
    setFailed(true);
  };

  if (failed || !currentSrc) {
    const Icon = CATEGORY_ICON[category];
    return (
      <div
        className={`w-full h-full bg-gradient-to-br ${CATEGORY_GRADIENT[category]} flex flex-col items-center justify-center p-4 text-center select-none ${className}`}
      >
        <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-3 text-slate-300">
          <Icon className="w-6 h-6" />
        </div>
        <span className="font-display font-bold text-xs text-slate-200 line-clamp-3 leading-snug">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading="lazy"
      onError={handleError}
      className={className}
    />
  );
}
