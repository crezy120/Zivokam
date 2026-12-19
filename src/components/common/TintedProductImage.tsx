import React, { useEffect, useState } from 'react';
import { SafeImage } from '../SafeImage';
import { normalizeHex, recolorGarmentDataUrl } from '../../utils/garmentColor';

interface TintedProductImageProps {
  src?: string;
  alt: string;
  tintHex?: string | null;
  fallbackLabel?: string;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}

/**
 * Displays a product image with optional live garment color recoloring.
 * Prefers smart canvas background-preserving RGB recoloring and gracefully
 * falls back to a CSS color-blend tint if CORS prevents canvas pixel access.
 */
export const TintedProductImage: React.FC<TintedProductImageProps> = ({
  src,
  alt,
  tintHex,
  fallbackLabel,
  className = '',
  onClick,
}) => {
  const cleanSrc = String(src || '').trim();
  const activeHex = tintHex ? normalizeHex(tintHex, '') : '';
  const [tintedUrl, setTintedUrl] = useState<string | null>(null);
  const [useCssFallback, setUseCssFallback] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!cleanSrc || !activeHex) {
      setTintedUrl(null);
      setUseCssFallback(false);
      return;
    }

    setUseCssFallback(false);
    recolorGarmentDataUrl(cleanSrc, activeHex).then((result) => {
      if (cancelled) return;
      if (result) {
        setTintedUrl(result);
        setUseCssFallback(false);
      } else {
        setTintedUrl(null);
        setUseCssFallback(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [cleanSrc, activeHex]);

  if (!activeHex) {
    return (
      <SafeImage
        src={cleanSrc}
        alt={alt}
        fallbackLabel={fallbackLabel}
        className={className}
        onClick={onClick}
      />
    );
  }

  if (tintedUrl) {
    return (
      <SafeImage
        src={tintedUrl}
        alt={alt}
        fallbackLabel={fallbackLabel}
        className={className}
        onClick={onClick}
      />
    );
  }

  // Graceful instant fallback while processing or when CORS blocks canvas export
  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
      <SafeImage
        src={cleanSrc}
        alt={alt}
        fallbackLabel={fallbackLabel}
        className={className}
        onClick={onClick}
      />
      {useCssFallback && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundColor: activeHex,
            mixBlendMode: 'color',
            opacity: 0.72,
          }}
        />
      )}
    </div>
  );
};
