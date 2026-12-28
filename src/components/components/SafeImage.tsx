import React, { useState, useEffect } from 'react';
import { Package } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onImageFail?: () => void;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  onClick,
  onImageFail,
}) => {
  const cleanSrc = String(src || '')
    .trim()
    .replace(/&amp;/g, '&');
  const [attempt, setAttempt] = useState(0);
  const [waitingRetry, setWaitingRetry] = useState(false);

  useEffect(() => {
    setAttempt(0);
    setWaitingRetry(false);
  }, [cleanSrc]);

  useEffect(() => {
    if (!waitingRetry) return;
    const timer = window.setTimeout(() => {
      setWaitingRetry(false);
      setAttempt(2);
    }, 850);
    return () => window.clearTimeout(timer);
  }, [waitingRetry]);

  const isHttp = /^https?:\/\//i.test(cleanSrc);
  const failed = !cleanSrc || attempt >= 3;

  if (failed) {
    return (
      <div
        onClick={onClick}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-orange-50 text-slate-400 select-none ${className}`}
      >
        <Package className="w-7 h-7 opacity-60" />
        {fallbackLabel && (
          <span className="mt-1 px-2 text-[10px] font-semibold text-slate-500 text-center line-clamp-1">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  const referrerPolicy: React.HTMLAttributeReferrerPolicy =
    attempt === 1 ? 'strict-origin-when-cross-origin' : 'no-referrer';

  const handleImgError = () => {
    if (!isHttp) {
      setAttempt(3);
      onImageFail?.();
      return;
    }
    if (attempt === 0) {
      setAttempt(1);
      return;
    }
    if (attempt === 1) {
      setWaitingRetry(true);
      return;
    }
    setAttempt(3);
    onImageFail?.();
  };

  if (waitingRetry) {
    return (
      <div
        onClick={onClick}
        className={`flex items-center justify-center bg-slate-50 text-slate-300 select-none ${className}`}
      >
        <Package className="w-6 h-6 opacity-40 animate-pulse" />
      </div>
    );
  }

  return (
    <img
      key={`${cleanSrc}-${attempt}`}
      src={cleanSrc}
      alt={alt}
      referrerPolicy={referrerPolicy}
      loading="lazy"
      onError={handleImgError}
      className={className}
    />
  );
};

export function isImageIconSource(val?: string): boolean {
  const s = (val || '').trim();
  return (
    s.startsWith('http://') ||
    s.startsWith('https://') ||
    s.startsWith('data:image/') ||
    s.startsWith('/')
  );
}

interface CategoryIconProps {
  icon?: string;
  alt?: string;
  imgClassName?: string;
  emojiClassName?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  icon,
  alt = 'Category',
  imgClassName = 'w-5 h-5 rounded object-cover shrink-0',
  emojiClassName = 'leading-none',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [icon]);

  const clean = (icon || '').trim();
  if (isImageIconSource(clean) && !failed) {
    return (
      <img
        src={clean}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={imgClassName}
      />
    );
  }

  return <span className={emojiClassName}>{!clean || failed ? '🛍️' : clean}</span>;
};
