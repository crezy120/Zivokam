export type OrderRingPresetId =
  | 'classic_bell'
  | 'cash_register'
  | 'urgent_ring'
  | 'soft_chime';

export interface OrderRingConfig {
  enabled: boolean;
  preset: OrderRingPresetId;
  ringOnTicket: boolean;
  volume: number; // 0.2 to 1.0
}

export const ORDER_RING_PRESETS: Array<{ id: OrderRingPresetId; label: string; desc: string }> = [
  { id: 'classic_bell', label: 'Classic Shop Bell', desc: 'Loud repeating counter bell (3 bursts)' },
  { id: 'cash_register', label: 'Retail Ding-Dong', desc: 'Bright 3-note retail alert' },
  { id: 'urgent_ring', label: 'Urgent Order Siren', desc: 'High-attention phone style ring' },
  { id: 'soft_chime', label: 'Gentle Chime', desc: 'Clean soft store chime' },
];

export const DEFAULT_ORDER_RING_CONFIG: OrderRingConfig = {
  enabled: true,
  preset: 'classic_bell',
  ringOnTicket: true,
  volume: 0.85,
};

export const ADMIN_RING_STORAGE_KEY = 'zivokam_admin_ring_cfg_v1';
export const SELLER_RING_STORAGE_KEY = 'zivokam_seller_ring_cfg_v1';

export function loadOrderRingConfig(storageKey: string): OrderRingConfig {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_ORDER_RING_CONFIG;
    const parsed = JSON.parse(raw) as Partial<OrderRingConfig>;
    return {
      enabled: parsed.enabled ?? DEFAULT_ORDER_RING_CONFIG.enabled,
      preset: parsed.preset || DEFAULT_ORDER_RING_CONFIG.preset,
      ringOnTicket: parsed.ringOnTicket ?? DEFAULT_ORDER_RING_CONFIG.ringOnTicket,
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.min(1, Math.max(0.15, parsed.volume))
          : DEFAULT_ORDER_RING_CONFIG.volume,
    };
  } catch {
    return DEFAULT_ORDER_RING_CONFIG;
  }
}

export function saveOrderRingConfig(storageKey: string, cfg: OrderRingConfig): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export function unlockAudioEngine(): boolean {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return true;
  } catch {
    return false;
  }
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'triangle'
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.01, gainPeak),
    ctx.currentTime + startOffset + 0.02
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    ctx.currentTime + startOffset + duration
  );

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.03);
}

export function playOrderRing(
  preset: OrderRingPresetId = 'classic_bell',
  volume = 0.85
): boolean {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const v = Math.min(1, Math.max(0.15, volume)) * 0.42;

    if (preset === 'classic_bell') {
      // 3 bright repeating double-bell bursts (~2.2s total)
      [0, 0.72, 1.44].forEach((offset) => {
        scheduleTone(ctx, 880, offset, 0.24, v, 'triangle');
        scheduleTone(ctx, 1318.5, offset + 0.14, 0.34, v * 0.95, 'sine');
      });
    } else if (preset === 'cash_register') {
      // Crisp retail counter chime
      scheduleTone(ctx, 1046.5, 0, 0.22, v, 'triangle');
      scheduleTone(ctx, 1318.5, 0.16, 0.22, v, 'triangle');
      scheduleTone(ctx, 1567.98, 0.32, 0.52, v, 'sine');
      scheduleTone(ctx, 2093, 0.56, 0.55, v * 0.85, 'sine');
    } else if (preset === 'urgent_ring') {
      // Multi-pulse high-attention phone-style ring
      [0, 0.55, 1.1, 1.65].forEach((offset) => {
        scheduleTone(ctx, 987.77, offset, 0.16, v, 'square');
        scheduleTone(ctx, 1318.5, offset + 0.17, 0.22, v * 0.9, 'square');
      });
    } else {
      // soft_chime
      scheduleTone(ctx, 587.33, 0, 0.35, v * 0.8, 'sine');
      scheduleTone(ctx, 880, 0.22, 0.5, v * 0.85, 'sine');
    }

    return true;
  } catch {
    return false;
  }
}

export function playMessageChime(volume = 0.65): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const v = Math.min(1, Math.max(0.15, volume)) * 0.26;
    scheduleTone(ctx, 740, 0, 0.15, v, 'sine');
    scheduleTone(ctx, 987.77, 0.12, 0.25, v, 'sine');
  } catch {
    // Ignore audio errors
  }
}
