import React, { useEffect, useState } from 'react';
import { FileText, Mail, MapPin, Phone, RotateCcw, ShieldCheck, Truck, X } from 'lucide-react';
import { StoreSettings } from '../types/store';
import { AppLang } from '../utils/i18n';

export type PolicyTabKey = 'all' | 'refund' | 'shipping' | 'privacy' | 'terms' | 'contact';

interface PolicyModalProps {
  open: boolean;
  initialTab?: PolicyTabKey;
  settings: StoreSettings;
  lang?: AppLang;
  onClose: () => void;
}

export const PolicyModal: React.FC<PolicyModalProps> = ({
  open,
  initialTab = 'all',
  settings,
  lang = 'en',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<PolicyTabKey>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const isHi = lang === 'hi';
  const storeName = settings.storeName || 'ZIVOKAM';
  const supportEmail = settings.email || 'support@zivokam.in';
  const supportPhone = settings.phone || '+91-9876543210';
  const storeAddress = settings.address || 'Mumbai, Maharashtra, India';

  const tabs: Array<{ key: PolicyTabKey; label: string }> = [
    { key: 'all', label: isHi ? 'सभी नीतियां' : 'All Policies' },
    { key: 'refund', label: isHi ? 'रिफंड और रिटर्न' : 'Refund & Cancellation' },
    { key: 'shipping', label: isHi ? 'शिपिंग नीति' : 'Shipping Policy' },
    { key: 'privacy', label: isHi ? 'प्राइवेसी पॉलिसी' : 'Privacy Policy' },
    { key: 'terms', label: isHi ? 'नियम व शर्तें' : 'Terms & Conditions' },
    { key: 'contact', label: isHi ? 'संपर्क करें' : 'Contact Us' },
  ];

  const showSection = (key: Exclude<PolicyTabKey, 'all'>) =>
    activeTab === 'all' || activeTab === key;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl animate-modal border border-slate-200 overflow-hidden">
        {/* Sticky Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
          <div>
            <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
              {storeName} — {isHi ? 'कानूनी व स्टोर नीतियां' : 'Store Policies & Legal'}
            </h3>
            <p className="text-[11px] text-slate-500">
              {isHi
                ? 'रिटर्न, रिफंड, शिपिंग, प्राइवेसी, नियम व शर्तें और संपर्क विवरण'
                : 'Return, Refund, Cancellation, Shipping, Privacy Policy, Terms & Contact'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy modal"
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
                activeTab === tab.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs leading-relaxed text-slate-700">
          {showSection('refund') && (
            <section className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-2">
              <h4 className="font-extrabold text-sm flex items-center gap-2 text-amber-900">
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>
                  {isHi
                    ? 'रिटर्न, रिप्लेसमेंट और रिफंड नीति (Refund & Cancellation Policy)'
                    : 'Return, Replacement, Cancellation & Refund Policy'}
                </span>
              </h4>
              <p>{settings.returnPolicy}</p>
              <ul className="list-disc pl-4 space-y-1 text-[11px]">
                <li>
                  {isHi
                    ? 'ऑर्डर कैंसलेशन: ऑर्डर डिस्पैच (Shipped) होने से पहले ग्राहक "My Orders" से सीधे ऑर्डर रद्द कर सकते हैं।'
                    : 'Order Cancellation: Orders can be cancelled directly from "My Orders" before dispatch/shipment.'}
                </li>
                <li>
                  {isHi
                    ? 'रिफंड समय-सीमा: एक बार रिटर्न पिकअप पूरा और वेरिफाई हो जाने पर, ऑनलाइन पेमेंट (UPI/Card) का रिफंड 5–7 कार्यदिवसों (Working Days) के अंदर मूल पेमेंट खाते में भेज दिया जाता है।'
                    : 'Refund Timeline: Once a cancelled order or verified return pickup is approved, refunds for prepaid orders are processed within 5–7 working days to the original payment method / UPI account.'}
                </li>
              </ul>
            </section>
          )}

          {showSection('shipping') && (
            <section className="p-4 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 space-y-2">
              <h4 className="font-extrabold text-sm flex items-center gap-2 text-sky-900">
                <Truck className="w-4 h-4 shrink-0" />
                <span>
                  {isHi ? 'शिपिंग और डिलीवरी नीति (Shipping Policy)' : 'Shipping & Delivery Policy'}
                </span>
              </h4>
              <p>{settings.shippingPolicy}</p>
              <p className="text-[11px]">
                {isHi
                  ? 'डिस्पैच होने के बाद ग्राहक को "My Orders" में कूरियर ट्रैकिंग आईडी और लाइव स्टेटस उपलब्ध कराया जाता है।'
                  : 'Courier tracking ID and live delivery updates are provided inside "My Orders" as soon as your parcel is dispatched.'}
              </p>
            </section>
          )}

          {showSection('privacy') && (
            <section className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 space-y-2">
              <h4 className="font-extrabold text-sm flex items-center gap-2 text-slate-900">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{isHi ? 'गोपनीयता नीति (Privacy Policy)' : 'Privacy Policy'}</span>
              </h4>
              <p>
                {isHi
                  ? `${storeName} आपकी व्यक्तिगत जानकारी की सुरक्षा के लिए प्रतिबद्ध है। हम केवल आपका नाम, मोबाइल नंबर, डिलीवरी पता और ऑर्डर विवरण एकत्र करते हैं ताकि आपका ऑर्डर समय पर डिलीवर किया जा सके और ग्राहक सहायता दी जा सके।`
                  : `${storeName} respects your privacy and is committed to protecting your personal data. We only collect your name, mobile number, delivery address, and order details strictly for order processing, courier delivery, invoicing, and customer support.`}
              </p>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-600">
                <li>
                  {isHi
                    ? 'हम किसी भी थर्ड-पार्टी मार्केटिंग कंपनी को आपका मोबाइल नंबर या पता नहीं बेचते या साझा नहीं करते।'
                    : 'We never sell, rent, or trade your personal contact information to third parties. Data is shared solely with logistics partners to deliver your orders.'}
                </li>
                <li>
                  {isHi
                    ? 'ऑनलाइन भुगतान सुरक्षित पेमेंट चैनल्स और एन्क्रिप्टेड कनेक्शन (HTTPS) के माध्यम से प्रोसेस किए जाते हैं। हम आपके UPI PIN या कार्ड की गोपनीय जानकारी सेव नहीं करते।'
                    : 'All online payments are processed over secure HTTPS channels. We do not store sensitive card credentials or UPI PINs.'}
                </li>
                <li>
                  {isHi
                    ? `डेटा से जुड़े किसी भी प्रश्न या जानकारी हटाने के लिए ${supportEmail} पर संपर्क करें।`
                    : `For any privacy or data-deletion requests, contact us at ${supportEmail} or ${supportPhone}.`}
                </li>
              </ul>
            </section>
          )}

          {showSection('terms') && (
            <section className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 space-y-2">
              <h4 className="font-extrabold text-sm flex items-center gap-2 text-slate-900">
                <FileText className="w-4 h-4 text-brand shrink-0" />
                <span>
                  {isHi ? 'नियम और शर्तें (Terms & Conditions)' : 'Terms & Conditions'}
                </span>
              </h4>
              <p>
                {isHi
                  ? `${storeName} वेबसाइट का उपयोग करके और ऑर्डर देकर आप निम्नलिखित शर्तों से सहमत होते हैं:`
                  : `By accessing and placing an order with ${storeName}, you agree to the following terms and conditions:`}
              </p>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-600">
                <li>
                  {isHi
                    ? 'प्रोडक्ट कीमतें भारतीय रुपये (INR) में दर्शाई गई हैं और स्टॉक उपलब्धता के आधार पर बदल सकती हैं।'
                    : 'All product prices are listed in Indian Rupees (INR) and are subject to stock availability.'}
                </li>
                <li>
                  {isHi
                    ? 'संदिग्ध, फर्जी या गलत पते वाले ऑर्डर को रद्द करने का अधिकार स्टोर प्रशासन के पास सुरक्षित है।'
                    : `${storeName} reserves the right to cancel orders with incomplete addresses, unverified payment references, or suspected fraudulent activity.`}
                </li>
                <li>
                  {isHi
                    ? 'स्क्रीन सेटिंग्स के अनुसार प्रोडक्ट के रंग में हल्का अंतर हो सकता है। क्षतिग्रस्त या गलत प्रोडक्ट के लिए 360° अनबॉक्सिंग वीडियो अनिवार्य है।'
                    : 'Minor color variations may occur due to display lighting. A 360° parcel opening video is required to verify transit damage or wrong-item claims.'}
                </li>
                <li>
                  {isHi
                    ? 'सभी विवाद भारतीय कानून के अंतर्गत निपटाए जाएंगे।'
                    : 'All transactions and disputes are governed by the laws of India.'}
                </li>
              </ul>
            </section>
          )}

          {showSection('contact') && (
            <section className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-2">
              <h4 className="font-extrabold text-sm text-emerald-900">
                {isHi ? 'संपर्क एवं शिकायत निवारण (Contact Us)' : 'Contact Us & Support'}
              </h4>
              <div className="space-y-1.5 text-xs">
                <p className="font-bold">{storeName}</p>
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>{supportPhone}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>{supportEmail}</span>
                </p>
                <p className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                  <span>{storeAddress}</span>
                </p>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
