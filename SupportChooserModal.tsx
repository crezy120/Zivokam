import React, { useState } from 'react';
import { Headphones, MessageCircle, Phone, X } from 'lucide-react';
import { AppLang, UI_DICT } from '../utils/i18n';

export function buildSupportLinks(
  rawPhone: string,
  rawWhatsapp?: string,
  prefillMessage = ''
): { telHref: string; waHref: string; displayPhone: string; displayWa: string } {
  const cleanPhone = String(rawPhone || '').trim();
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  const telNumber =
    phoneDigits.length === 10
      ? `+91${phoneDigits}`
      : phoneDigits
        ? `+${phoneDigits}`
        : '';

  const waSource = String(rawWhatsapp || '').trim() || cleanPhone;
  let waDigits = waSource.replace(/\D/g, '');
  if (waDigits.length === 10) {
    waDigits = `91${waDigits}`;
  } else if (waDigits.length === 11 && waDigits.startsWith('0')) {
    waDigits = `91${waDigits.slice(1)}`;
  }

  const telHref = telNumber ? `tel:${telNumber}` : '#';
  const waHref = waDigits
    ? `https://wa.me/${waDigits}${
        prefillMessage.trim() ? `?text=${encodeURIComponent(prefillMessage.trim())}` : ''
      }`
    : '#';

  return {
    telHref,
    waHref,
    displayPhone: cleanPhone || '+91 98765 43210',
    displayWa: waSource || cleanPhone || '+91 98765 43210',
  };
}

interface SupportChooserModalProps {
  open: boolean;
  storeName: string;
  phone: string;
  whatsappNumber?: string;
  customerName?: string;
  lang?: AppLang;
  onClose: () => void;
}

export const SupportChooserModal: React.FC<SupportChooserModalProps> = ({
  open,
  storeName,
  phone,
  whatsappNumber,
  customerName,
  lang = 'en',
  onClose,
}) => {
  const t = UI_DICT[lang];
  const topics = [
    { id: 'order', label: t.supportTopicOrder },
    { id: 'payment', label: t.supportTopicPayment },
    { id: 'return', label: t.supportTopicReturn },
    { id: 'bulk', label: t.supportTopicBulk },
    { id: 'other', label: t.supportTopicOther },
  ];

  const [selectedTopic, setSelectedTopic] = useState<string>(topics[0].id);
  const [note, setNote] = useState('');

  if (!open) return null;

  const chosenLabel = topics.find((item) => item.id === selectedTopic)?.label || topics[0].label;
  const greeting =
    lang === 'hi'
      ? `नमस्ते ${storeName} टीम,${customerName ? ` मैं ${customerName} बोल रहा/रही हूँ।` : ''} मुझे "${chosenLabel}" के बारे में मदद चाहिए।${
          note.trim() ? `\nविवरण: ${note.trim()}` : ''
        }`
      : `Hi ${storeName} Support,${customerName ? ` I am ${customerName}.` : ''} I need help with: ${chosenLabel}.${
          note.trim() ? `\nDetails: ${note.trim()}` : ''
        }`;

  const { telHref, waHref, displayPhone, displayWa } = buildSupportLinks(
    phone,
    whatsappNumber,
    greeting
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-scale-in">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Headphones className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-bold text-sm">{t.supportModalTitle}</h3>
              <p className="text-[11px] text-slate-300">{storeName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close support dialog"
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">{t.supportModalSubtitle}</p>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-800 block">{t.supportTopicLabel}</label>
            <div className="grid grid-cols-1 gap-1.5">
              {topics.map((topic) => {
                const active = selectedTopic === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setSelectedTopic(topic.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition flex items-center justify-between ${
                      active
                        ? 'border-brand bg-brand-soft text-slate-900 font-bold'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span>{topic.label}</span>
                    <span
                      className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${
                        active ? 'border-brand bg-brand' : 'border-slate-300'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              {t.supportMessageLabel}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.supportMessagePlaceholder}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl outline-none focus:border-brand"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span className="truncate">{t.startWhatsappWithTopic}</span>
            </a>

            <a
              href={telHref}
              onClick={onClose}
              className="py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition"
            >
              <Phone className="w-4 h-4" />
              <span className="truncate">{t.callSupportNow}</span>
            </a>
          </div>

          <div className="text-[11px] text-slate-500 text-center tabular-nums">
            WhatsApp: {displayWa} · Call: {displayPhone}
          </div>
        </div>
      </div>
    </div>
  );
};
