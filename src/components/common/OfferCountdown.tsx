import React, { useEffect, useState } from 'react';
import { Clock, Flame } from 'lucide-react';
import { AppLang } from '../../utils/i18n';

interface OfferCountdownProps {
  endsAt?: string;
  variant?: 'compact' | 'banner' | 'admin';
  lang?: AppLang;
}

export function formatTimeLeft(targetMs: number, nowMs: number): {
  expired: boolean;
  days: number;
  hours: string;
  minutes: string;
  seconds: string;
  text: string;
} {
  const diff = targetMs - nowMs;
  if (!Number.isFinite(targetMs) || diff <= 0) {
    return {
      expired: true,
      days: 0,
      hours: '00',
      minutes: '00',
      seconds: '00',
      text: '00:00:00',
    };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hoursNum = Math.floor((totalSec % 86400) / 3600);
  const minutesNum = Math.floor((totalSec % 3600) / 60);
  const secondsNum = totalSec % 60;
  const hours = String(hoursNum).padStart(2, '0');
  const minutes = String(minutesNum).padStart(2, '0');
  const seconds = String(secondsNum).padStart(2, '0');
  const text = days > 0 ? `${days}d ${hours}h ${minutes}m ${seconds}s` : `${hours}:${minutes}:${seconds}`;
  return { expired: false, days, hours, minutes, seconds, text };
}

export const OfferCountdown: React.FC<OfferCountdownProps> = ({
  endsAt,
  variant = 'compact',
  lang = 'en',
}) => {
  const targetMs = endsAt ? Date.parse(endsAt) : NaN;
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!Number.isFinite(targetMs)) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetMs]);

  if (!Number.isFinite(targetMs)) return null;

  const info = formatTimeLeft(targetMs, nowMs);

  if (variant === 'admin') {
    if (info.expired) {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px] font-extrabold tabular-nums">
          <Clock className="w-2.5 h-2.5" />
          <span>TIMER ENDED</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-extrabold tabular-nums">
        <Clock className="w-2.5 h-2.5" />
        <span>Ends {info.text}</span>
      </span>
    );
  }

  if (info.expired) return null;

  if (variant === 'compact') {
    return (
      <div className="flex items-center gap-1 text-[10px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-1.5 py-0.5 tabular-nums w-fit">
        <Flame className="w-3 h-3 text-rose-600 shrink-0" />
        <span>
          {lang === 'hi' ? 'ऑफर शेष' : 'Ends in'} {info.text}
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs">
      <div className="flex items-center gap-1.5 font-extrabold text-rose-800">
        <Flame className="w-4 h-4 text-rose-600 shrink-0" />
        <span>{lang === 'hi' ? 'ऑफर समाप्त होने में' : 'Limited-Time Offer Ends In'}</span>
      </div>
      <div className="flex items-center gap-1 font-mono font-extrabold text-rose-900 tabular-nums">
        {info.days > 0 && (
          <span className="px-1.5 py-0.5 rounded bg-white border border-rose-200">
            {info.days}d
          </span>
        )}
        <span className="px-1.5 py-0.5 rounded bg-white border border-rose-200">
          {info.hours}h
        </span>
        <span className="px-1.5 py-0.5 rounded bg-white border border-rose-200">
          {info.minutes}m
        </span>
        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white">
          {info.seconds}s
        </span>
      </div>
    </div>
  );
};
