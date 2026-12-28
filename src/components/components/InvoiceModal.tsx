import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import { Check, Download, Printer, X } from 'lucide-react';
import { OrderRecord, StoreSettings } from '../types/store';
import { formatDateTimeIN } from '../utils/vault';
import { AppLang, UI_DICT } from '../utils/i18n';

interface InvoiceModalProps {
  order: OrderRecord | null;
  settings: StoreSettings;
  lang?: AppLang;
  onClose: () => void;
}

function pdfSafe(val: string | number | undefined | null): string {
  return String(val ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  order,
  settings,
  lang = 'en',
  onClose,
}) => {
  const [downloaded, setDownloaded] = useState(false);

  if (!order) return null;
  const t = UI_DICT[lang];

  const handleDownloadPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const margin = 40;
    const contentW = pageW - margin * 2;
    let y = 44;

    // Header bar
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 92, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(pdfSafe(settings.storeName || 'ZIVOKAM'), margin, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225);
    doc.text(pdfSafe(settings.storeTagline), margin, y + 15);
    doc.text(
      pdfSafe(`Ph: ${settings.phone} | Email: ${settings.email}`),
      margin,
      y + 29
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(251, 191, 36);
    doc.text('TAX / WHOLESALE INVOICE', pageW - margin, y - 2, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(255, 255, 255);
    doc.text(`Invoice #: ${pdfSafe(order.id)}`, pageW - margin, y + 14, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225);
    doc.text(pdfSafe(formatDateTimeIN(order.created_at)), pageW - margin, y + 28, {
      align: 'right',
    });

    y = 114;

    // Store address line
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8.5);
    const storeAddrLines = doc.splitTextToSize(
      `Seller Address: ${pdfSafe(settings.address)}`,
      contentW
    );
    doc.text(storeAddrLines, margin, y);
    y += storeAddrLines.length * 12 + 12;

    // Customer & Payment card
    const addrLines = doc.splitTextToSize(
      pdfSafe(order.delivery_address || 'Not provided'),
      contentW * 0.52
    );
    const rightInfoCount = order.tracking_id ? 4 : 3;
    const boxHeight = Math.max(76, 36 + Math.max(addrLines.length, rightInfoCount) * 13);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentW, boxHeight, 6, 6, 'FD');

    let leftY = y + 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('BILL TO / CUSTOMER DETAILS', margin + 12, leftY);

    leftY += 14;
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe(order.customer_name), margin + 12, leftY);

    leftY += 13;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(`Mobile: +91 ${pdfSafe(order.customer_phone)}`, margin + 12, leftY);

    leftY += 13;
    doc.text(addrLines, margin + 12, leftY);

    let rightY = y + 18;
    const rightX = pageW - margin - 12;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('PAYMENT & DISPATCH', rightX, rightY, { align: 'right' });

    rightY += 14;
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Mode: ${pdfSafe(order.payment_mode)} | Status: ${pdfSafe(order.status)}`,
      rightX,
      rightY,
      { align: 'right' }
    );

    rightY += 13;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(`Ref / UTR: ${pdfSafe(order.utr_ref || 'N/A')}`, rightX, rightY, { align: 'right' });

    if (order.courier_name || order.tracking_id) {
      rightY += 13;
      doc.text(
        pdfSafe(
          `Tracking: ${order.courier_name ? `${order.courier_name} - ` : ''}${
            order.tracking_id || ''
          }`
        ),
        rightX,
        rightY,
        { align: 'right' }
      );
    }

    y += boxHeight + 22;

    // Items table header
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentW, 24, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text('Product', margin + 10, y + 15);
    doc.text('Qty', margin + 320, y + 15, { align: 'center' });
    doc.text('Rate', margin + 405, y + 15, { align: 'right' });
    doc.text('Amount', pageW - margin - 10, y + 15, { align: 'right' });
    y += 32;

    // Items rows
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    order.items.forEach((item) => {
      const variantLabel = [item.selectedColor, item.selectedSize].filter(Boolean).join(' / ');
      const fullLabel = `${item.title}${variantLabel ? ` (${variantLabel})` : ''}`;
      const titleLines = doc.splitTextToSize(pdfSafe(fullLabel), 270);
      const rowH = Math.max(20, titleLines.length * 13 + 6);
      if (y + rowH > 740) {
        doc.addPage();
        y = 48;
      }
      doc.setTextColor(15, 23, 42);
      doc.text(titleLines, margin + 10, y);
      doc.text(String(item.qty), margin + 320, y, { align: 'center' });
      doc.text(`Rs. ${item.price}`, margin + 405, y, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(`Rs. ${item.price * item.qty}`, pageW - margin - 10, y, { align: 'right' });
      doc.setFont('helvetica', 'normal');

      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + rowH - 8, pageW - margin, y + rowH - 8);
      y += rowH;
    });

    y += 12;
    if (y > 730) {
      doc.addPage();
      y = 48;
    }

    // Totals
    const totRight = pageW - margin - 10;
    const codFeeVal = Number(order.cod_fee ?? 0);
    const baseShipVal =
      order.base_shipping !== undefined
        ? Number(order.base_shipping)
        : Math.max(0, Number(order.shipping || 0) - codFeeVal);
    const walletVal = Number(order.wallet_used ?? 0);
    const couponLabel =
      order.coupon_codes && order.coupon_codes.length > 0
        ? `Discount (${order.coupon_codes.join(' + ')})`
        : 'Discount';

    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`Subtotal: Rs. ${order.subtotal}`, totRight, y, { align: 'right' });
    y += 16;
    if (codFeeVal > 0) {
      doc.text(`Shipping: Rs. ${baseShipVal}`, totRight, y, { align: 'right' });
      y += 16;
      doc.text(`COD Handling Fee: Rs. ${codFeeVal}`, totRight, y, { align: 'right' });
      y += 16;
    } else {
      doc.text(
        `${order.payment_mode === 'COD' && order.shipping > 0 ? 'Shipping / COD Fee' : 'Shipping'}: Rs. ${order.shipping}`,
        totRight,
        y,
        { align: 'right' }
      );
      y += 16;
    }
    if (order.discount > 0) {
      doc.setTextColor(4, 120, 87);
      doc.text(`${pdfSafe(couponLabel)}: -Rs. ${order.discount}`, totRight, y, { align: 'right' });
      y += 16;
    }
    if (walletVal > 0) {
      doc.setTextColor(67, 56, 202);
      doc.text(`Shopping Wallet Used: -Rs. ${walletVal}`, totRight, y, { align: 'right' });
      y += 16;
    }

    doc.setDrawColor(15, 23, 42);
    doc.line(pageW - margin - 210, y - 4, pageW - margin, y - 4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(`Grand Total: Rs. ${order.total}`, totRight, y + 12, { align: 'right' });

    // Footer
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      pdfSafe(`Thank you for shopping with ${settings.storeName || 'ZIVOKAM'}!`),
      margin,
      800
    );
    doc.text(pdfSafe(settings.copyright), pageW - margin, 800, { align: 'right' });

    const safeBrand = (settings.storeName || 'ZIVOKAM').replace(/[^a-zA-Z0-9_-]/g, '');
    doc.save(`${safeBrand}_Invoice_${order.id}.pdf`);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2400);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl animate-modal my-auto">
        <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 no-print">
          <span className="font-bold text-sm">{t.invoiceModalTitle}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
            >
              {downloaded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{t.pdfDownloaded}</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.downloadPdf}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-brand text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t.printInvoice}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="printable-invoice" className="p-6 space-y-5 text-xs text-slate-800">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">{settings.storeName}</h2>
              <p className="text-[11px] text-slate-500 mt-0.5">{settings.address}</p>
              <p className="text-[11px] text-slate-500">
                Phone: {settings.phone} | Email: {settings.email}
              </p>
            </div>
            <div className="text-right tabular-nums">
              <span className="px-2.5 py-1 rounded bg-slate-100 font-bold">INVOICE</span>
              <p className="font-mono font-bold mt-1.5">{order.id}</p>
              <p className="text-[11px] text-slate-500">{formatDateTimeIN(order.created_at)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Customer Details</p>
              <p className="font-bold text-slate-900 mt-0.5">{order.customer_name}</p>
              <p className="text-slate-600">+91 {order.customer_phone}</p>
              <p className="text-slate-600 mt-0.5">{order.delivery_address}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Payment &amp; Dispatch
              </p>
              <p className="font-bold text-slate-900 mt-0.5">Mode: {order.payment_mode}</p>
              <p className="text-slate-600 font-mono">Ref/UTR: {order.utr_ref || 'N/A'}</p>
              <p className="font-bold text-emerald-700 mt-0.5">Status: {order.status}</p>
              {(order.courier_name || order.tracking_id) && (
                <p className="text-[11px] text-slate-700 font-mono mt-0.5">
                  {order.courier_name ? `${order.courier_name}: ` : 'AWB: '}
                  {order.tracking_id}
                </p>
              )}
            </div>
          </div>

          <table className="w-full text-left border-collapse tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2">Product</th>
                <th className="py-2 text-center">Qty</th>
                <th className="py-2 text-right">Price</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((i, idx) => {
                const variantLabel = [i.selectedColor, i.selectedSize].filter(Boolean).join(' · ');
                return (
                  <tr key={idx}>
                    <td className="py-2 font-semibold">
                      <span>{i.title}</span>
                      {variantLabel && (
                        <span className="block text-[11px] font-medium text-slate-500">
                          {variantLabel}
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-center">{i.qty}</td>
                    <td className="py-2 text-right">₹{i.price}</td>
                    <td className="py-2 text-right font-bold">₹{i.price * i.qty}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="border-t border-slate-200 pt-3 space-y-1 text-right tabular-nums">
            <p>
              Subtotal: <strong>₹{order.subtotal}</strong>
            </p>
            {Number(order.cod_fee ?? 0) > 0 ? (
              <>
                <p>
                  Shipping:{' '}
                  <strong>
                    ₹
                    {order.base_shipping !== undefined
                      ? order.base_shipping
                      : Math.max(0, Number(order.shipping || 0) - Number(order.cod_fee || 0))}
                  </strong>
                </p>
                <p className="text-amber-800">
                  COD Handling Fee: <strong>+₹{order.cod_fee}</strong>
                </p>
              </>
            ) : (
              <p>
                {order.payment_mode === 'COD' && order.shipping > 0 ? 'Shipping / COD Fee' : 'Shipping'}:{' '}
                <strong>₹{order.shipping}</strong>
              </p>
            )}
            {order.discount > 0 && (
              <p className="text-emerald-700">
                Discount
                {order.coupon_codes && order.coupon_codes.length > 0
                  ? ` (${order.coupon_codes.join(' + ')})`
                  : ''}
                : <strong>-₹{order.discount}</strong>
              </p>
            )}
            {Number(order.wallet_used ?? 0) > 0 && (
              <p className="text-indigo-700">
                Shopping Wallet Used: <strong>-₹{order.wallet_used}</strong>
              </p>
            )}
            <p className="text-base font-extrabold text-slate-900 pt-1">
              Grand Total: ₹{order.total}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
