import React, { useState } from 'react';
import { OrderRecord, Product, ReturnRequest, SupportTicket } from '../../types/store';
import { formatDateTimeIN } from '../../utils/vault';
import { SafeImage } from '../SafeImage';

interface AdminReturnsTabProps {
  orders: OrderRecord[];
  products: Product[];
  returnRequests: ReturnRequest[];
  tickets: SupportTicket[];
  onAcceptReturnModal: (ret: ReturnRequest) => void;
  onRejectReturnModal: (ret: ReturnRequest) => void;
  onDeleteReturnRequest: (retId: string) => void;
  onReplyTicket: (ticketId: string, replyText: string) => void;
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
          <span className="text-xs font-bold text-slate-600 tabular-nums">
            {returnRequests.length} Requests
          </span>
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

      {/* Customer Help / Support Tickets */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            Customer Help / Support Tickets ({tickets.length})
          </h3>
          <span className="text-xs text-slate-500">Help popup submissions</span>
        </div>

        {tickets.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
            No customer help tickets raised yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {tickets.map((t, idx) => {
              const draftVal =
                replyDrafts[t.id] !== undefined ? replyDrafts[t.id] : t.adminReply || '';
              return (
                <div
                  key={`${t.id}-${idx}`}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs"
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
                        className={`font-bold ${
                          t.adminReply ? 'text-emerald-700' : 'text-sky-700'
                        }`}
                      >
                        {t.adminReply ? 'Replied' : t.status}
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
                  <p className="text-slate-700">
                    <strong>Customer:</strong> {t.customerName}
                    {t.customerPhone ? ` (+91 ${t.customerPhone})` : ''}
                  </p>
                  <p className="font-bold text-slate-800">
                    <strong>Topic:</strong> {t.topic}
                  </p>
                  {t.message && (
                    <p className="text-slate-700 bg-white border border-slate-200 rounded-lg p-2">
                      {t.message}
                    </p>
                  )}
                  {t.adminReply && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-0.5">
                      <p className="font-bold text-emerald-900">
                        Admin Reply ({t.repliedAt ? formatDateTimeIN(t.repliedAt) : 'Sent'}):
                      </p>
                      <p>{t.adminReply}</p>
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={draftVal}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      placeholder="Write reply / next steps for customer..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand"
                    />
                    <button
                      type="button"
                      onClick={() => onReplyTicket(t.id, draftVal)}
                      className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold shrink-0"
                    >
                      {t.adminReply ? 'Update Reply' : 'Send Reply'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cancelled & Returned Orders Log */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-3">
        <h3 className="text-sm font-extrabold text-slate-900">
          Cancelled &amp; Returned Orders Log ({relevantOrders.length})
        </h3>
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
