import React from 'react';
import { X } from 'lucide-react';
import { StoreSettings } from '../types/store';
import { AppLang, UI_DICT } from '../utils/i18n';

interface PolicyModalProps {
  open: boolean;
  settings: StoreSettings;
  lang?: AppLang;
  onClose: () => void;
}

export const PolicyModal: React.FC<PolicyModalProps> = ({
  open,
  settings,
  lang = 'en',
  onClose,
}) => {
  if (!open) return null;
  const t = UI_DICT[lang];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-modal space-y-4 border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-bold text-base text-slate-900">{t.policyCardTitle}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy modal"
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-3 text-xs leading-relaxed">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
            <p className="font-bold mb-1">{t.returnReplacementPolicy}</p>
            <p>{settings.returnPolicy}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
            <p className="font-bold mb-1">{t.shippingDeliveryPolicy}</p>
            <p>{settings.shippingPolicy}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
