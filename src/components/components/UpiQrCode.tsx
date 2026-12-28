import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check } from 'lucide-react';
import { AppLang, UI_DICT } from '../utils/i18n';

interface UpiQrCodeProps {
  upiId: string;
  upiName: string;
  amount: number;
  lang?: AppLang;
  onCopySuccess?: (msg: string) => void;
}

export const UpiQrCode: React.FC<UpiQrCodeProps> = ({
  upiId,
  upiName,
  amount,
  lang = 'en',
  onCopySuccess,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const t = UI_DICT[lang];

  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    upiName
  )}&am=${Number(amount).toFixed(2)}&cu=INR&tn=ZIVOKAM_ORDER`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [upiUri]);

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      onCopySuccess?.(lang === 'hi' ? 'UPI आईडी कॉपी हो गई' : 'UPI ID copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopySuccess?.(
        lang === 'hi'
          ? 'कॉपी नहीं हो सकी — UPI आईडी हाथ से चुनें'
          : 'Copy failed — select UPI ID manually'
      );
    }
  };

  return (
    <div className="p-4 rounded-xl bg-white border border-slate-200 text-center space-y-3">
      <div className="flex items-center justify-between text-xs font-bold text-slate-600">
        <span>
          {t.payExact}{' '}
          <strong className="text-brand text-sm tabular-nums">₹{amount}</strong>
        </span>
        <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
          {t.scanAndPay}
        </span>
      </div>

      <div className="mx-auto w-44 h-44 flex items-center justify-center bg-white p-2 rounded-xl border border-slate-200">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`UPI QR Code for ₹${amount}`}
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="text-xs text-slate-400">{t.generatingQr}</div>
        )}
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-center gap-2 text-xs text-slate-600">
          <span>{t.upiIdLabel}</span>
          <span className="font-mono font-bold text-slate-900 select-all">{upiId}</span>
          <button
            type="button"
            onClick={handleCopyUpi}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition"
            title={t.copy}
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? t.copied : t.copy}</span>
          </button>
        </div>
        <p className="text-[11px] text-slate-400">{t.upiAppsHint}</p>
      </div>
    </div>
  );
};
