import React, { useState } from 'react';
import { CheckCircle2, Download, Lock, MessageSquare, RotateCcw, Send } from 'lucide-react';
import { OrderRecord, Product, ReturnRequest, SupportTicket } from '../../types/store';
import { downloadCsvFile, formatDateTimeIN, getCustomerTicketThread } from '../../utils/vault';
import { SafeImage } from '../SafeImage';

interface AdminReturnsTabProps {
  orders: OrderRecord[];
  products: Product[];
  returnRequests: ReturnRequest[];
  tickets: SupportTicket[];
  onAcceptReturnModal: (ret: ReturnRequest) => void;
  onRejectReturnModal: (ret: ReturnRequest) => void;
  onDeleteReturnRequest: (retId: string) => void;
  onReplyTicket: (
    ticketId: string,
    replyText: string,
    nextStatus?: 'Replied' | 'Resolved' | 'Open'
  ) => void;
  onDeleteTicket: (ticketId: string) => void;
  onClearOrderLogEntry: (orderId: string) => void;
  onOpenProofPhoto: (ret: ReturnRequest, photoIndex: number) => void;
}

export const AdminReturnsTab: React.FC<AdminReturnsTabProps> = ({
  orders,
  products,
  returnRequests,
  tickets,
  onAcceptReturnModal,
  onRejectReturnModal,
  onDeleteReturnRequest,
  onReplyTicket,
  onDeleteTicket,
  onClearOrderLogEntry,
  onOpenProofPhoto,
}) => {
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const relevantOrders = orders.filter(
    (o) =>
      o.status === 'Return Requested' ||
      o.status === 'Return Approved' ||
      o.status === 'Cancelled' ||
      Boolean(o.return_reason) ||
      Boolean(o.cancel_reason)
  );

  return (
    <div className="space-y-5">
      {/* Return Proof Verification */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Return Proof Verification (4 Photos + 1 Video)
            </h2>
            <p className="text-xs text-slate-500">
              Inspect proof media against ordered items, approve with return instructions, or reject with reason.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600 tabular-nums">
              {returnRequests.length} Requests
            </span>
            <button
              type="button"
              disabled={returnRequests.length === 0}
              onClick={() => {
                if (!returnRequests.length) return;
                const headers = [
                  'Return ID',
                  'Order ID',
                  'Customer Name',
                  'Customer Phone',
                  'Status',
                  'Reason',
                  'Video File',
                  'Admin Note',
                  'Created At',
                ];
                const rows = returnRequests.map((r) => [
                  r.id,
                  r.orderId,
                  r.customerName,
                  r.customerPhone,
                  r.status,
                  r.reason,
                  r.videoName || '',
                  r.approveNote || r.rejectReason || '',
                  formatDateTimeIN(r.createdAt),
                ]);
                downloadCsvFile(
                  `ZIVOKAM_Returns_${new Date().toISOString().slice(0, 10)}.csv`,
                  [headers, ...rows]
                );
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>

        {returnRequests.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">No return proof requests submitted yet.</p>
        ) : (
          <div className="space-y-3">
            {returnRequests.map((r, idx) => {
              const ord = orders.find((o) => String(o.id) === String(r.orderId));
              const items = ord?.items || [];
              return (
                <div
                  key={`${r.id}-${idx}`}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-extrabold text-slate-900">{r.id}</span>
                      <span className="text-slate-600 ml-2">
                        Order: <strong className="font-mono">{r.orderId}</strong>
                      </span>
                      <span className="text-slate-400 ml-2">{formatDateTimeIN(r.createdAt)}</span>
                    </div>
                    <span
                      className={`font-bold ${
                        r.status === 'Return Approved'
                          ? 'text-emerald-700'
                          : r.status === 'Return Rejected'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>

                  <p className="text-slate-700">
                    <strong>Customer:</strong> {r.customerName} (+91 {r.customerPhone})
                  </p>
                  <p className="text-slate-700">
                    <strong>Return Reason:</strong> {r.reason}
                    {r.note ? ` — ${r.note}` : ''}
                  </p>

                  {r.rejectReason && (
                    <p className="font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                      Reject Reason: {r.rejectReason}
                    </p>
                  )}

                  {r.approveNote && (
                    <p className="font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                      <strong>{r.approveCompany || 'ZIVOKAM CLOTHES'} Return Note:</strong>{' '}
                      {r.approveNote}
                    </p>
                  )}

                  {/* Ordered Product Details */}
                  {items.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-1.5">
                      <p className="text-[11px] font-bold text-indigo-900">
                        Ordered Product Details (Match With Return Proof)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {items.map((it, idx) => {
                          const matchedProd = products.find(
                            (p) => String(p.id) === String(it.id) || p.title === it.title
                          );
                          return (
                            <div
                              key={`${it.id}-${idx}`}
                              className="flex items-center gap-3 p-2 rounded-lg bg-white border border-slate-200"
                            >
                              <SafeImage
                                src={it.image || matchedProd?.images?.[0]}
                                alt={it.title}
                                className="w-12 h-12 object-cover rounded-md border border-slate-200 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-bold text-slate-900 truncate">
                                  {it.title}
                                </p>
                                <p className="text-[11px] text-slate-600 tabular-nums">
                                  Qty: {it.qty} · ₹{it.price}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 4 Proof Photos */}
                  {r.photoPreviews && r.photoPreviews.length > 0 ? (
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold text-slate-700">
                        Customer Return Proof Photos (Click to enlarge):
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {r.photoPreviews.map((p, idx) => (
                          <div
                            key={`${p.label}-${idx}`}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white space-y-1"
                          >
                            {p.dataUrl ? (
                              <img
                                src={p.dataUrl}
                                alt={p.label}
                                onClick={() => onOpenProofPhoto(r, idx)}
                                className="w-full h-20 object-cover rounded-md border border-slate-100 cursor-pointer hover:opacity-90"
                              />
                            ) : (
                              <div className="w-full h-20 bg-slate-100 rounded-md flex items-center justify-center text-[10px] text-slate-400">
                                Stored Locally
                              </div>
                            )}
                            <p className="text-[10px] font-bold text-slate-700 truncate">
                              {p.label}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-amber-700 font-semibold">
                      Photos proof count: {r.photosCount || 0}
                    </p>
                  )}

                  {/* Video Proof */}
                  {r.videoDataUrl ? (
                    <div>
                      <p className="text-[11px] font-bold text-slate-700 mb-1">
                        Product Video ({r.videoName}, {r.videoSizeMB} MB):
                      </p>
                      <video
                        src={r.videoDataUrl}
                        controls
                        className="w-full max-h-52 rounded-lg border border-slate-200 bg-black"
                      />
                    </div>
                  ) : (
                    <p className="text-[11px] font-semibold text-indigo-800">
                      Video Proof: {r.videoName || 'Uploaded'} ({r.videoSizeMB || '?'} MB)
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onAcceptReturnModal(r)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                    >
                      Accept Return &amp; Add Note
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectReturnModal(r)}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px]"
                    >
                      Reject Return (With Reason)
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReturnRequest(r.id)}
                      className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold text-[11px]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Customer Help / Support Tickets (Live Two-Way Conversations) */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-brand" />
              <span>Customer Help / Support Tickets ({tickets.length})</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Live two-way conversation stays open until you click &ldquo;Mark Resolved&rdquo;.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-amber-700 tabular-nums">
              {tickets.filter((tk) => tk.status === 'Open').length} Open ·{' '}
              {tickets.filter((tk) => tk.status === 'Resolved').length} Resolved
            </span>
            <button
              type="button"
              disabled={tickets.length === 0}
              onClick={() => {
                if (!tickets.length) return;
                const headers = [
                  'Ticket ID',
                  'Order ID',
                  'Customer Name',
                  'Customer Phone',
                  'Status',
                  'Subject',
                  'Message',
                  'Admin Reply',
                  'Created At',
                ];
                const rows = tickets.map((t) => [
                  t.id,
                  t.orderId || '',
                  t.customerName,
                  t.customerPhone,
                  t.status,
                  t.topic || '',
                  t.message,
                  t.adminReply || '',
                  formatDateTimeIN(t.createdAt),
                ]);
                downloadCsvFile(
                  `ZIVOKAM_Customer_Tickets_${new Date().toISOString().slice(0, 10)}.csv`,
                  [headers, ...rows]
                );
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>

        {tickets.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
            No customer help tickets raised yet.
          </p>
        ) : (
          <div className="space-y-3">
            {tickets.map((t, idx) => {
              const draftVal = replyDrafts[t.id] ?? '';
              const thread = getCustomerTicketThread(t);
              const isResolved = t.status === 'Resolved';

              const handleSendReply = () => {
                if (!draftVal.trim()) return;
                onReplyTicket(t.id, draftVal.trim(), 'Replied');
                setReplyDrafts((prev) => ({ ...prev, [t.id]: '' }));
              };

              const handleMarkResolved = () => {
                onReplyTicket(
                  t.id,
                  draftVal.trim() || 'Issue resolved and closed by ZIVOKAM Support.',
                  'Resolved'
                );
                setReplyDrafts((prev) => ({ ...prev, [t.id]: '' }));
              };

              return (
                <div
                  key={`${t.id}-${idx}`}
                  className={`p-4 rounded-xl border space-y-3 text-xs ${
                    t.status === 'Open'
                      ? 'border-amber-300 bg-amber-50/25'
                      : isResolved
                      ? 'border-emerald-200 bg-emerald-50/20'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-extrabold text-slate-900">{t.id}</span>
                      {t.orderId && (
                        <span className="text-slate-600 ml-2">
                          Order: <strong className="font-mono">{t.orderId}</strong>
                        </span>
                      )}
                      <span className="text-slate-400 ml-2">{formatDateTimeIN(t.createdAt)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-extrabold px-2 py-0.5 rounded-md text-[11px] uppercase ${
                          isResolved
                            ? 'bg-emerald-100 text-emerald-800'
                            : t.status === 'Replied'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        ● {isResolved ? 'Resolved · Closed' : t.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteTicket(t.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-slate-700">
                    <p>
                      <strong>Customer:</strong> {t.customerName}
                      {t.customerPhone ? ` (+91 ${t.customerPhone})` : ''}
                    </p>
                    <p className="font-bold text-slate-800">
                      Topic: <span className="text-brand">{t.topic}</span>
                    </p>
                  </div>

                  {/* Conversation Bubbles */}
                  <div className="space-y-2 p-3 rounded-xl bg-white border border-slate-200 max-h-64 overflow-y-auto">
                    {thread.map((msg) => {
                      const isAdmin = msg.sender === 'admin';
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-xl px-3 py-2 border ${
                              isAdmin
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-slate-50 text-slate-900 border-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3 mb-0.5">
                              <span
                                className={`text-[10px] font-bold ${
                                  isAdmin ? 'text-amber-300' : 'text-slate-700'
                                }`}
                              >
                                {isAdmin
                                  ? 'ZIVOKAM Admin'
                                  : msg.senderName || t.customerName || 'Customer'}
                              </span>
                              <span
                                className={`text-[9px] tabular-nums ${
                                  isAdmin ? 'text-slate-300' : 'text-slate-400'
                                }`}
                              >
                                {formatDateTimeIN(msg.createdAt)}
                              </span>
                            </div>
                            <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {isResolved ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-100/70 border border-emerald-200 text-emerald-950">
                      <span className="font-bold inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-emerald-700" />
                        <span>
                          Conversation Closed (Marked Resolved
                          {t.resolvedAt ? ` · ${formatDateTimeIN(t.resolvedAt)}` : ''})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onReplyTicket(t.id, '', 'Open')}
                        className="px-3 py-1 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-900 font-bold text-[11px] inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reopen Chat</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2 pt-0.5">
                      <input
                        type="text"
                        value={draftVal}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSendReply();
                          }
                        }}
                        placeholder="Write reply in this open conversation..."
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand"
                      />
                      <button
                        type="button"
                        onClick={handleSendReply}
                        className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold shrink-0 inline-flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Reply</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleMarkResolved}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0 inline-flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Resolved</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cancelled & Returned Orders Log */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">
            Cancelled &amp; Returned Orders Log ({relevantOrders.length})
          </h3>
          <button
            type="button"
            disabled={relevantOrders.length === 0}
            onClick={() => {
              if (!relevantOrders.length) return;
              const headers = [
                'Order ID',
                'Customer Name',
                'Customer Phone',
                'Status',
                'Total (INR)',
                'Cancelled By',
                'Cancel Reason',
                'Return Reason',
                'Created At',
              ];
              const rows = relevantOrders.map((o) => [
                o.id,
                o.customer_name,
                o.customer_phone,
                o.status,
                o.total,
                o.cancelled_by || '',
                o.cancel_reason || '',
                o.return_reason || '',
                formatDateTimeIN(o.created_at),
              ]);
              downloadCsvFile(
                `ZIVOKAM_Cancelled_Returned_Log_${new Date().toISOString().slice(0, 10)}.csv`,
                [headers, ...rows]
              );
            }}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>
        </div>
        {relevantOrders.length === 0 ? (
          <p className="text-xs text-slate-500">No returns or cancellations recorded yet.</p>
        ) : (
          <div className="space-y-2.5">
            {relevantOrders.map((o, idx) => (
              <div
                key={`${o.id}-${idx}`}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <span>
                    <span className="font-mono">{o.id}</span> · {o.customer_name} (+91{' '}
                    {o.customer_phone})
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-brand">{o.status}</span>
                    <button
                      type="button"
                      onClick={() => onClearOrderLogEntry(o.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                    >
                      Clear Entry
                    </button>
                  </div>
                </div>
                {o.return_reason && (
                  <p className="text-amber-900">Return Reason: {o.return_reason}</p>
                )}
                {o.cancel_reason && (
                  <p className="text-rose-700">Cancel Reason: {o.cancel_reason}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
