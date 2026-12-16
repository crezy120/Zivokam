import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { Product } from '../../types/store';
import {
  compressReviewPhotoToDataUrl,
  downloadCsvFile,
  formatDateTimeIN,
} from '../../utils/vault';
import { SafeImage } from '../SafeImage';

interface AdminReviewsTabProps {
  products: Product[];
  onDeleteReview: (productId: string, reviewIndex: number) => void;
  onAddAdminReview: (
    productId: string,
    reviewerName: string,
    rating: number,
    comment: string,
    photos: string[]
  ) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminReviewsTab: React.FC<AdminReviewsTabProps> = ({
  products,
  onDeleteReview,
  onAddAdminReview,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<
    'all' | 'photos' | 'verified' | '5' | '4' | '3' | 'low'
  >('all');
  const [lightbox, setLightbox] = useState<{
    photos: string[];
    index: number;
    title: string;
    user: string;
    rating: number;
    comment: string;
  } | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newProdId, setNewProdId] = useState(products[0]?.id || '');
  const [newUserName, setNewUserName] = useState('');
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [newPhotos, setNewPhotos] = useState<string[]>([]);
  const [compressing, setCompressing] = useState(false);

  const allReviews = useMemo(() => {
    return products.flatMap((p) =>
      (p.reviews || []).map((r, idx) => ({
        productId: p.id,
        productTitle: p.title,
        productImage: p.images?.[0] || '',
        reviewIndex: idx,
        ...r,
        cleanPhotos: (r.photos || []).filter(Boolean),
      }))
    );
  }, [products]);

  const stats = useMemo(() => {
    const total = allReviews.length;
    const avg =
      total > 0
        ? (
            allReviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) / total
          ).toFixed(1)
        : '0.0';
    const verified = allReviews.filter((r) => r.verifiedPurchase || r.orderId).length;
    const withPhotos = allReviews.filter((r) => r.cleanPhotos.length > 0).length;
    return { total, avg, verified, withPhotos };
  }, [allReviews]);

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allReviews.filter((r) => {
      if (filterMode === 'photos' && r.cleanPhotos.length === 0) return false;
      if (filterMode === 'verified' && !r.verifiedPurchase && !r.orderId) return false;
      if (filterMode === '5' && Number(r.rating) !== 5) return false;
      if (filterMode === '4' && Number(r.rating) !== 4) return false;
      if (filterMode === '3' && Number(r.rating) !== 3) return false;
      if (filterMode === 'low' && Number(r.rating) > 2) return false;

      if (!q) return true;
      return (
        r.productTitle.toLowerCase().includes(q) ||
        r.user.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        (r.orderId || '').toLowerCase().includes(q)
      );
    });
  }, [allReviews, filterMode, search]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const remaining = Math.max(0, 3 - newPhotos.length);
    if (remaining <= 0) {
      onToast('Maximum 3 photos allowed per review', 'info');
      return;
    }
    setCompressing(true);
    const compressed = await Promise.all(
      files.slice(0, remaining).map((f) => compressReviewPhotoToDataUrl(f, 640))
    );
    setNewPhotos((prev) => [...prev, ...compressed.filter(Boolean)].slice(0, 3));
    setCompressing(false);
  };

  const handleCreateReview = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = newProdId || products[0]?.id;
    if (!targetId) {
      onToast('Add a product first', 'error');
      return;
    }
    if (!newUserName.trim() || (!newComment.trim() && newPhotos.length === 0)) {
      onToast('Enter customer name and comment or photo', 'error');
      return;
    }
    onAddAdminReview(
      targetId,
      newUserName.trim(),
      newRating,
      newComment.trim() || 'Great product!',
      newPhotos
    );
    setNewUserName('');
    setNewRating(5);
    setNewComment('');
    setNewPhotos([]);
    setShowAddForm(false);
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400">Total Reviews</span>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400">Average Rating</span>
          <p className="text-2xl font-extrabold text-amber-500 mt-1">{stats.avg} ★</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400">Verified Orders</span>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{stats.verified}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400">Photo Reviews</span>
          <p className="text-2xl font-extrabold text-brand mt-1">{stats.withPhotos}</p>
        </div>
      </div>

      {/* Main Reviews Panel */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Customer Product Reviews &amp; Photos ({filteredReviews.length})
            </h2>
            <p className="text-xs text-slate-500">
              View delivered order photo reviews, inspect uploaded product photos, or remove unwanted reviews.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!filteredReviews.length) {
                  onToast('No reviews to export', 'error');
                  return;
                }
                const headers = [
                  'Product ID',
                  'Product Title',
                  'Reviewer Name',
                  'Rating',
                  'Verified Purchase',
                  'Order ID',
                  'Photos Count',
                  'Comment',
                  'Created At',
                ];
                const rows = filteredReviews.map((r) => [
                  r.productId,
                  r.productTitle,
                  r.user,
                  r.rating,
                  r.verifiedPurchase || r.orderId ? 'Yes' : 'No',
                  r.orderId || '',
                  r.cleanPhotos.length,
                  r.comment,
                  r.createdAt ? formatDateTimeIN(r.createdAt) : '',
                ]);
                downloadCsvFile(
                  `ZIVOKAM_Reviews_${new Date().toISOString().slice(0, 10)}.csv`,
                  [headers, ...rows]
                );
                onToast(`Downloaded ${filteredReviews.length} reviews CSV`, 'success');
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>Download CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNewProdId((prev) => prev || products[0]?.id || '');
                setShowAddForm((v) => !v);
              }}
              className="px-4 py-2 rounded-xl bg-brand text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? 'Close Form' : 'Add Photo Review'}</span>
            </button>
          </div>
        </div>

        {/* Optional Add Customer Review Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreateReview}
            className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs"
          >
            <h3 className="font-bold text-slate-900">Publish Customer Photo Review</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Product *</label>
                <select
                  value={newProdId || products[0]?.id || ''}
                  onChange={(e) => setNewProdId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  {products.map((p, idx) => (
                    <option key={`${p.id}-${idx}`} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Customer Name *</label>
                <input
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="e.g. Anjali Sharma"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none focus:border-brand"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Star Rating</label>
                <select
                  value={newRating}
                  onChange={(e) => setNewRating(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                >
                  <option value={5}>5 Stars — Excellent</option>
                  <option value={4}>4 Stars — Good</option>
                  <option value={3}>3 Stars — Average</option>
                  <option value={2}>2 Stars — Below Avg</option>
                  <option value={1}>1 Star — Poor</option>
                </select>
              </div>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Review Text</label>
              <textarea
                rows={2}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Write customer feedback..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white outline-none focus:border-brand"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 font-bold text-slate-800 inline-flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-brand" />
                <span>
                  {compressing ? 'Compressing...' : `Upload Product Photos (${newPhotos.length}/3)`}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={compressing || newPhotos.length >= 3}
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
              {newPhotos.map((src, idx) => (
                <div
                  key={idx}
                  className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-300 bg-white"
                >
                  <img src={src} alt={`Upload ${idx + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setNewPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-900/80 text-white text-[10px] flex items-center justify-center"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="submit"
                disabled={compressing}
                className="ml-auto px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                Publish Review
              </button>
            </div>
          </form>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product, customer name, order ID, or review text..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 outline-none focus:border-brand"
            />
          </div>
          <select
            value={filterMode}
            onChange={(e) =>
              setFilterMode(
                e.target.value as 'all' | 'photos' | 'verified' | '5' | '4' | '3' | 'low'
              )
            }
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
          >
            <option value="all">All Reviews ({allReviews.length})</option>
            <option value="photos">With Customer Photos ({stats.withPhotos})</option>
            <option value="verified">Verified Delivered Orders ({stats.verified})</option>
            <option value="5">5 Stars Only</option>
            <option value="4">4 Stars Only</option>
            <option value="3">3 Stars Only</option>
            <option value="low">1–2 Stars Only</option>
          </select>
        </div>

        {/* Review Cards */}
        {filteredReviews.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl text-xs text-slate-500">
            No reviews found matching your filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
            {filteredReviews.map((r, idx) => (
              <div
                key={`${r.productId}-${r.id || 'rev'}-${r.reviewIndex}-${idx}`}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SafeImage
                        src={r.productImage}
                        alt={r.productTitle}
                        fallbackLabel={r.productTitle}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-brand truncate">{r.productTitle}</p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                          <span className="font-bold text-slate-900">{r.user}</span>
                          {(r.verifiedPurchase || r.orderId) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>
                                  Verified{r.orderId ? ` (${r.orderId})` : ''}
                                </span>
                              </span>
                            </>
                          )}
                          {r.createdAt && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{formatDateTimeIN(r.createdAt)}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteReview(r.productId, r.reviewIndex)}
                      aria-label={`Delete review by ${r.user}`}
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1 text-amber-500 font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-500" />
                    <span>{Number(r.rating) || 5}.0</span>
                    <span className="ml-1 tracking-tight">
                      {'★'.repeat(Number(r.rating) || 5)}
                    </span>
                  </div>

                  <p className="text-slate-700 leading-relaxed">{r.comment}</p>

                  {r.cleanPhotos.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {r.cleanPhotos.map((src, pIdx) => (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() =>
                            setLightbox({
                              photos: r.cleanPhotos,
                              index: pIdx,
                              title: r.productTitle,
                              user: r.user,
                              rating: Number(r.rating) || 5,
                              comment: r.comment,
                            })
                          }
                          className="w-16 h-16 rounded-lg overflow-hidden border border-slate-300 hover:border-brand transition bg-white"
                        >
                          <img
                            src={src}
                            alt={`Customer photo ${pIdx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Admin Review Photo Lightbox */}
      {lightbox && lightbox.photos[lightbox.index] && (
        <div
          className="fixed inset-0 z-[80] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightbox(null);
          }}
        >
          <div className="bg-white w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between text-xs">
              <div className="min-w-0">
                <p className="font-bold truncate">{lightbox.title}</p>
                <p className="text-[11px] text-slate-300">
                  {lightbox.user} ·{' '}
                  <span className="text-amber-400">{'★'.repeat(lightbox.rating)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[65vh] overflow-hidden">
              <img
                src={lightbox.photos[lightbox.index]}
                alt="Customer review photo"
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="p-4 space-y-3 text-xs">
              <p className="text-slate-700">{lightbox.comment}</p>
              {lightbox.photos.length > 1 && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={lightbox.index <= 0}
                    onClick={() =>
                      setLightbox((prev) =>
                        prev && prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {lightbox.index + 1} / {lightbox.photos.length}
                  </span>
                  <button
                    type="button"
                    disabled={lightbox.index >= lightbox.photos.length - 1}
                    onClick={() =>
                      setLightbox((prev) =>
                        prev && prev.index < prev.photos.length - 1
                          ? { ...prev, index: prev.index + 1 }
                          : prev
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold inline-flex items-center gap-1"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
