declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
      push?: (...args: unknown[]) => void;
    };
    _fbq?: unknown;
  }
}

const initializedPixels = new Set<string>();
let scriptInjected = false;

export function sanitizePixelId(raw?: string): string {
  const digits = String(raw || '').trim().replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 24 ? digits : '';
}

export function initMetaPixel(rawPixelId?: string): void {
  const pixelId = sanitizePixelId(rawPixelId);
  if (!pixelId || typeof window === 'undefined' || typeof document === 'undefined') return;

  try {
    if (!window.fbq) {
      const fbqFn = function (...args: unknown[]) {
        if (fbqFn.callMethod) {
          fbqFn.callMethod(...args);
        } else {
          fbqFn.queue?.push(args);
        }
      } as NonNullable<Window['fbq']>;

      fbqFn.queue = [];
      fbqFn.loaded = true;
      fbqFn.version = '2.0';
      fbqFn.push = fbqFn;
      window.fbq = fbqFn;
      if (!window._fbq) window._fbq = fbqFn;
    }

    if (!scriptInjected) {
      scriptInjected = true;
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(script);
    }

    if (!initializedPixels.has(pixelId)) {
      initializedPixels.add(pixelId);
      window.fbq('init', pixelId);
      window.fbq('track', 'PageView');
    }
  } catch {
    // Ignore ad-blocker or browser script errors
  }
}

export function trackMetaEvent(
  eventName: 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Purchase',
  params?: Record<string, unknown>
): void {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function' || initializedPixels.size === 0) {
    return;
  }
  try {
    window.fbq('track', eventName, params || {});
  } catch {
    // Ignore tracking errors so shopping flow is never blocked
  }
}
