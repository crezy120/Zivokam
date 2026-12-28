import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  FlipHorizontal2,
  Move,
  RefreshCw,
  RotateCcw,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { Product, ProductColorVariant, StoreSettings } from '../types/store';
import { AppLang } from '../utils/i18n';
import {
  captureTryOnComposite,
  prepareTryOnCutout,
  TryOnCutoutResult,
} from '../utils/tryOnCutout';

interface LiveTrialRoomModalProps {
  open: boolean;
  product: Product;
  settings: StoreSettings;
  lang?: AppLang;
  selectedColorId: string;
  selectedSize?: string;
  onSelectColor: (variant: ProductColorVariant) => void;
  onAddToCart: (options: {
    size?: string;
    color?: string;
    colorHex?: string;
    image?: string;
  }) => void;
  onClose: () => void;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const LiveTrialRoomModal: React.FC<LiveTrialRoomModalProps> = ({
  open,
  product,
  settings,
  lang = 'en',
  selectedColorId,
  selectedSize,
  onSelectColor,
  onAddToCart,
  onClose,
  onToast,
}) => {
  const hi = lang === 'hi';
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const selfieImgRef = useRef<HTMLImageElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );

  const [cameraState, setCameraState] = useState<'loading' | 'live' | 'error'>('loading');
  const [cameraErr, setCameraErr] = useState('');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrored, setMirrored] = useState(true);
  const [uploadedSelfieUrl, setUploadedSelfieUrl] = useState<string>('');

  // Fit & position state (% offsets relative to stage center)
  const [garmentScale, setGarmentScale] = useState(1.0);
  const [garmentWidthFactor, setGarmentWidthFactor] = useState(1.0);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(2);
  const [opacity, setOpacity] = useState(0.95);
  const [removeBg, setRemoveBg] = useState(true);
  const [showGuide, setShowGuide] = useState(true);
  const [showControls, setShowControls] = useState(false);

  // Cutout image state
  const [cutout, setCutout] = useState<TryOnCutoutResult>({
    url: '',
    bgRemoved: false,
    isCorsBlocked: false,
    width: 1,
    height: 1,
  });
  const [processingCutout, setProcessingCutout] = useState(false);

  // Snapshot state
  const [flashActive, setFlashActive] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState('');

  const colorVariants = product.color_variants || [];
  const activeColor =
    colorVariants.find((v) => v.id === selectedColorId) || colorVariants[0] || null;
  const firstRealVariantImg =
    colorVariants.find((v) => v.images && v.images.length > 0)?.images?.[0] || '';
  const activeUsesAutoTint = Boolean(
    activeColor && activeColor.autoTint && (!activeColor.images || activeColor.images.length === 0)
  );
  const rawGarmentSrc =
    (activeColor && activeColor.images.length > 0 ? activeColor.images[0] : '') ||
    product.images?.[0] ||
    firstRealVariantImg ||
    '';
  const activeTintHex = activeUsesAutoTint ? activeColor?.hex || null : null;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'user' | 'environment') => {
      stopCamera();
      setUploadedSelfieUrl('');
      setCameraState('loading');
      setCameraErr('');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraState('error');
        setCameraErr(
          hi
            ? 'Is browser mein live camera support nahi hai — apni selfie photo upload karke try karein!'
            : 'Live camera is not available on this browser — upload your photo instead!'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 720 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        streamRef.current = stream;
        setMirrored(mode === 'user');
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraState('live');
      } catch {
        setCameraState('error');
        setCameraErr(
          hi
            ? 'Camera permission allow nahi hui ya webcam nahi mila — niche apni photo upload karke Trial Room use karein!'
            : 'Camera permission was blocked or unavailable — upload a selfie photo below to try this on!'
        );
      }
    },
    [hi, stopCamera]
  );

  // Start / stop camera with modal lifecycle
  useEffect(() => {
    if (!open) {
      stopCamera();
      setCapturedUrl('');
      setUploadedSelfieUrl('');
      return;
    }
    setCapturedUrl('');
    setShowGuide(true);
    void startCamera(facingMode);
    return () => {
      stopCamera();
    };
  }, [open, facingMode, startCamera, stopCamera]);

  // Prepare garment cutout whenever color, image, or BG removal toggle changes
  useEffect(() => {
    if (!open || !rawGarmentSrc) return;
    let cancelled = false;
    setProcessingCutout(true);
    prepareTryOnCutout(rawGarmentSrc, activeTintHex, removeBg).then((res) => {
      if (cancelled) return;
      setCutout(res);
      setProcessingCutout(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, rawGarmentSrc, activeTintHex, removeBg]);

  if (!open) return null;

  const resetFit = () => {
    setGarmentScale(1.0);
    setGarmentWidthFactor(1.0);
    setOffsetX(0);
    setOffsetY(2);
    setOpacity(0.95);
    setShowGuide(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (capturedUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offsetX,
      origY: offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dxPct = ((e.clientX - dragRef.current.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragRef.current.startY) / rect.height) * 100;
    setOffsetX(Math.max(-42, Math.min(42, dragRef.current.origX + dxPct)));
    setOffsetY(Math.max(-35, Math.min(35, dragRef.current.origY + dyPct)));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSelfieUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        stopCamera();
        setUploadedSelfieUrl(reader.result);
        setMirrored(false);
        setCameraState('live');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSnapLook = async () => {
    const sourceEl = uploadedSelfieUrl ? selfieImgRef.current : videoRef.current;
    if (!sourceEl || !stageRef.current) {
      onToast?.(
        hi ? 'Pehle camera allow karein ya selfie photo upload karein' : 'Enable camera or upload a photo first',
        'info'
      );
      return;
    }
    setCapturing(true);
    setFlashActive(true);
    setTimeout(() => setFlashActive(false), 180);

    const rect = stageRef.current.getBoundingClientRect();
    const useMultiply = removeBg && !cutout.bgRemoved && cutout.isCorsBlocked;
    const dataUrl = await captureTryOnComposite({
      sourceEl,
      containerW: rect.width,
      containerH: rect.height,
      mirrored,
      garmentUrl: cutout.url || rawGarmentSrc,
      garmentScale,
      garmentWidthFactor,
      garmentOffsetX: offsetX,
      garmentOffsetY: offsetY,
      garmentOpacity: opacity,
      useMultiplyBlend: useMultiply,
      storeName: settings.storeName,
      productTitle: product.title,
      colorName: activeColor?.name,
      price: product.price,
    });
    setCapturing(false);
    if (dataUrl) {
      setCapturedUrl(dataUrl);
      onToast?.(hi ? 'Look capture ho gaya! Save ya share karein.' : 'Look captured! Save or share it.', 'success');
    } else {
      onToast?.(
        hi ? 'Photo capture nahi ho saki — dubara try karein.' : 'Could not capture photo — please try again.',
        'error'
      );
    }
  };

  const handleDownloadLook = () => {
    if (!capturedUrl) return;
    const a = document.createElement('a');
    a.href = capturedUrl;
    a.download = `${settings.storeName.toLowerCase()}-tryon-${Date.now()}.png`;
    a.click();
    onToast?.(hi ? 'Photo phone mein save ho gayi!' : 'Photo saved!', 'success');
  };

  const handleShareLook = async () => {
    if (!capturedUrl) return;
    try {
      const res = await fetch(capturedUrl);
      const blob = await res.blob();
      const file = new File([blob], `${settings.storeName.toLowerCase()}-look.png`, {
        type: 'image/png',
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${product.title} — ${settings.storeName}`,
          text: hi
            ? `${settings.storeName} Live Trial Room mein ye look kaisa lag raha hai? Sirf ₹${product.price}!`
            : `How does this look from ${settings.storeName} Live Trial Room? Only ₹${product.price}!`,
        });
        return;
      }
    } catch {
      // Fall through to download fallback
    }
    handleDownloadLook();
    onToast?.(
      hi
        ? 'Photo save ho gayi — ab WhatsApp / Insta pe bhej sakte ho!'
        : 'Photo saved — share it on WhatsApp or Instagram!',
      'info'
    );
  };

  const useMultiplyFallback = removeBg && !cutout.bgRemoved;
  const hasVisualSource = Boolean(uploadedSelfieUrl) || cameraState === 'live';

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/95 backdrop-blur-sm flex items-center justify-center sm:p-4">
      <div className="relative w-full h-[100dvh] sm:h-[92vh] sm:max-w-[480px] bg-slate-950 sm:rounded-3xl overflow-hidden flex flex-col border border-white/10 shadow-2xl">
        {/* Top Studio Bar */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-slate-950/90 border-b border-white/10 z-20 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5 truncate">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{hi ? 'Apna Live Trial Room' : 'Live Mirror Trial Room'}</span>
            </h3>
            <p className="text-[11px] text-slate-300 truncate">
              {product.title} · ₹{product.price}
              {activeColor?.name ? ` · ${activeColor.name}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!capturedUrl && (
              <button
                type="button"
                onClick={() => setShowGuide((g) => !g)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                  showGuide
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                    : 'bg-white/5 text-slate-300 border-white/15'
                }`}
              >
                {showGuide ? (hi ? 'Circle ON' : 'Guide ON') : hi ? 'Circle OFF' : 'Guide OFF'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close trial room"
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Camera / Selfie Stage */}
        <div
          ref={stageRef}
          className="relative flex-1 bg-slate-900 overflow-hidden select-none touch-none"
        >
          {/* Live Front/Rear Camera Video */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover transition-opacity duration-200 ${
              uploadedSelfieUrl || capturedUrl ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
            style={{ transform: mirrored ? 'scaleX(-1)' : 'none' }}
          />

          {/* Uploaded Selfie Fallback */}
          {uploadedSelfieUrl && !capturedUrl && (
            <img
              ref={selfieImgRef}
              src={uploadedSelfieUrl}
              alt="Your selfie"
              className="absolute inset-0 w-full h-full object-cover"
              style={{ transform: mirrored ? 'scaleX(-1)' : 'none' }}
            />
          )}

          {/* Standing Circle & Shoulder Fit Guide */}
          {showGuide && hasVisualSource && !capturedUrl && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-start pt-[6%] z-10">
              {/* Top Hint Banner */}
              <div className="mb-2 px-3 py-1 rounded-full bg-slate-950/75 border border-emerald-400/50 text-[11px] font-bold text-emerald-200 backdrop-blur-xs shadow-lg">
                {hi
                  ? 'Is circle mein khade ho jao — fit seedha dikhega!'
                  : 'Stand inside the circle for the best fit!'}
              </div>

              {/* Head / Face Oval Circle */}
              <div className="relative w-[30%] max-w-[138px] aspect-[3/3.6] rounded-full border-2 border-dashed border-emerald-400/90 shadow-[0_0_24px_rgba(52,211,153,0.28)] flex items-end justify-center pb-1.5">
                <span className="px-2 py-0.5 rounded-full bg-slate-950/70 text-[10px] font-bold text-white/90">
                  {hi ? 'Chehra yahan' : 'Face here'}
                </span>
              </div>

              {/* Subtle Neck Connector */}
              <div className="w-[10%] h-[2.5%] border-x-2 border-dashed border-emerald-400/55" />

              {/* Shoulder & Torso Fit Circle Frame */}
              <div className="w-[74%] h-[50%] rounded-t-[44%] rounded-b-[28px] border-2 border-dashed border-emerald-400/75 bg-emerald-400/[0.04] shadow-[0_0_32px_rgba(52,211,153,0.16)] flex items-end justify-center pb-2">
                <span className="px-2.5 py-0.5 rounded-full bg-slate-950/65 text-[10px] font-semibold text-emerald-200/90 inline-flex items-center gap-1">
                  <Move className="w-3 h-3" />
                  <span>{hi ? 'Kapda drag karke adjust karein' : 'Drag outfit to align'}</span>
                </span>
              </div>
            </div>
          )}

          {/* Live Draggable Garment Cutout Overlay */}
          {hasVisualSource && !capturedUrl && (cutout.url || rawGarmentSrc) && (
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="absolute z-20 cursor-grab active:cursor-grabbing flex items-center justify-center"
              style={{
                left: `${50 + offsetX}%`,
                top: `${56 + offsetY}%`,
                width: `${62 * garmentScale * garmentWidthFactor}%`,
                transform: 'translate(-50%, -50%)',
                opacity,
                mixBlendMode: useMultiplyFallback ? 'multiply' : 'normal',
              }}
            >
              <img
                src={cutout.url || rawGarmentSrc}
                alt={product.title}
                draggable={false}
                className="w-full h-auto max-h-[62vh] object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.45)] pointer-events-none"
              />
              {processingCutout && (
                <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/80 text-[10px] font-bold text-amber-300">
                  {hi ? 'Set ho raha...' : 'Fitting...'}
                </div>
              )}
            </div>
          )}

          {/* Camera Error / Permission Denied Fallback */}
          {cameraState === 'error' && !uploadedSelfieUrl && !capturedUrl && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center bg-slate-950/90 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-violet-300">
                <Camera className="w-8 h-8" />
              </div>
              <div className="space-y-1.5 max-w-xs">
                <h4 className="text-base font-extrabold text-white">
                  {hi ? 'Apni photo se try karein!' : 'Try it on your photo!'}
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">{cameraErr}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-brand hover:opacity-95 text-white text-xs font-extrabold inline-flex items-center gap-2 transition">
                  <Upload className="w-4 h-4" />
                  <span>{hi ? 'Selfie Photo Upload Karein' : 'Upload Selfie Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="user"
                    onChange={handleSelfieUpload}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void startCamera(facingMode)}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{hi ? 'Camera Retry' : 'Retry Camera'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Camera Loading Spinner */}
          {cameraState === 'loading' && !uploadedSelfieUrl && !capturedUrl && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950/85 text-white">
              <div className="w-10 h-10 rounded-full border-4 border-white/20 border-t-emerald-400 animate-spin" />
              <p className="text-xs font-bold text-slate-200">
                {hi ? 'Live mirror khul raha hai...' : 'Opening live mirror...'}
              </p>
            </div>
          )}

          {/* Shutter Flash */}
          {flashActive && (
            <div className="pointer-events-none absolute inset-0 z-40 bg-white/85 transition-opacity" />
          )}

          {/* Captured Snapshot Preview */}
          {capturedUrl && (
            <div className="absolute inset-0 z-30 bg-slate-950 flex flex-col items-center justify-center">
              <img
                src={capturedUrl}
                alt="Your captured look"
                className="w-full h-full object-contain"
              />
            </div>
          )}

          {/* Floating Quick Tools (Right Side) */}
          {hasVisualSource && !capturedUrl && (
            <div className="absolute right-3 top-3 z-30 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setMirrored((m) => !m)}
                title={hi ? 'Mirror Flip' : 'Mirror Flip'}
                className="w-9 h-9 rounded-full bg-slate-950/70 border border-white/20 text-white flex items-center justify-center backdrop-blur-xs hover:bg-slate-900 transition"
              >
                <FlipHorizontal2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFacingMode((f) => (f === 'user' ? 'environment' : 'user'))}
                title={hi ? 'Camera Badlein' : 'Switch Camera'}
                className="w-9 h-9 rounded-full bg-slate-950/70 border border-white/20 text-white flex items-center justify-center backdrop-blur-xs hover:bg-slate-900 transition"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setRemoveBg((v) => !v)}
                title={hi ? 'Smart BG Cutout' : 'Smart BG Cutout'}
                className={`px-2 py-1 rounded-full text-[9px] font-extrabold border backdrop-blur-xs transition ${
                  removeBg
                    ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                    : 'bg-slate-950/70 border-white/20 text-slate-300'
                }`}
              >
                {removeBg ? 'BG OFF' : 'ORIG'}
              </button>
              <button
                type="button"
                onClick={resetFit}
                title={hi ? 'Fit Reset' : 'Reset Fit'}
                className="w-9 h-9 rounded-full bg-slate-950/70 border border-white/20 text-white flex items-center justify-center backdrop-blur-xs hover:bg-slate-900 transition"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom Controls Dock */}
        <div className="bg-slate-950 border-t border-white/10 px-3.5 py-3 space-y-2.5 z-20 shrink-0">
          {!capturedUrl ? (
            <>
              {/* Live Color Variant Switcher */}
              {colorVariants.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  <span className="text-[10px] font-bold text-slate-400 shrink-0">
                    {hi ? 'Color:' : 'Color:'}
                  </span>
                  {colorVariants.map((cv) => {
                    const isSel = activeColor?.id === cv.id;
                    return (
                      <button
                        key={cv.id}
                        type="button"
                        onClick={() => onSelectColor(cv)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold shrink-0 transition ${
                          isSel
                            ? 'bg-white text-slate-950 border-white'
                            : 'bg-white/5 text-slate-200 border-white/15 hover:border-white/40'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-slate-400/60 shrink-0"
                          style={{ backgroundColor: cv.hex }}
                        />
                        <span>{cv.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Expandable Fit Sliders */}
              {showControls && (
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[11px] text-slate-200">
                  <label className="space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{hi ? 'Size' : 'Size'}</span>
                      <span className="tabular-nums text-emerald-300">
                        {Math.round(garmentScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.75}
                      step={0.02}
                      value={garmentScale}
                      onChange={(e) => setGarmentScale(Number(e.target.value))}
                      className="w-full accent-emerald-400"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{hi ? 'Chaudai (Width)' : 'Width'}</span>
                      <span className="tabular-nums text-emerald-300">
                        {Math.round(garmentWidthFactor * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1.35}
                      step={0.02}
                      value={garmentWidthFactor}
                      onChange={(e) => setGarmentWidthFactor(Number(e.target.value))}
                      className="w-full accent-emerald-400"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{hi ? 'Upar / Niche' : 'Up / Down'}</span>
                      <span className="tabular-nums text-emerald-300">{Math.round(offsetY)}%</span>
                    </div>
                    <input
                      type="range"
                      min={-30}
                      max={30}
                      step={1}
                      value={offsetY}
                      onChange={(e) => setOffsetY(Number(e.target.value))}
                      className="w-full accent-emerald-400"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{hi ? 'Blend / Opacity' : 'Opacity'}</span>
                      <span className="tabular-nums text-emerald-300">
                        {Math.round(opacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.55}
                      max={1}
                      step={0.02}
                      value={opacity}
                      onChange={(e) => setOpacity(Number(e.target.value))}
                      className="w-full accent-emerald-400"
                    />
                  </label>
                </div>
              )}

              {/* Primary Action Bar */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowControls((s) => !s)}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition ${
                      showControls
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{hi ? 'Fit' : 'Adjust'}</span>
                  </button>
                  <label
                    title={hi ? 'Photo Upload' : 'Upload Photo'}
                    className="cursor-pointer p-2.5 rounded-xl bg-white/10 border border-white/15 text-white hover:bg-white/15 transition"
                  >
                    <Upload className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={handleSelfieUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={capturing || !hasVisualSource}
                  onClick={handleSnapLook}
                  className="px-5 py-2.5 rounded-full bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-950 font-extrabold text-xs inline-flex items-center gap-2 shadow-lg transition"
                >
                  <Camera className="w-4 h-4" />
                  <span>{capturing ? (hi ? 'Saving...' : 'Snapping...') : hi ? 'Look Click' : 'Snap Look'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onAddToCart({
                      size: selectedSize || product.sizes?.[0] || '',
                      color: activeColor?.name || '',
                      colorHex: activeColor?.hex || '',
                      image:
                        activeColor?.images?.[0] ||
                        product.images?.[0] ||
                        firstRealVariantImg ||
                        '',
                    });
                    onClose();
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-brand hover:opacity-95 text-white font-bold text-xs inline-flex items-center gap-1.5 transition"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{hi ? 'Add' : 'Add'}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setCapturedUrl('')}
                className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{hi ? 'Retake' : 'Retake'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadLook}
                className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{hi ? 'Save' : 'Save'}</span>
              </button>
              <button
                type="button"
                onClick={handleShareLook}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{hi ? 'Share Look' : 'Share'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddToCart({
                    size: selectedSize || product.sizes?.[0] || '',
                    color: activeColor?.name || '',
                    colorHex: activeColor?.hex || '',
                    image:
                      activeColor?.images?.[0] ||
                      product.images?.[0] ||
                      firstRealVariantImg ||
                      '',
                  });
                  onClose();
                }}
                className="py-2.5 rounded-xl bg-brand hover:opacity-95 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{hi ? 'Cart Me' : 'Add to Cart'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
