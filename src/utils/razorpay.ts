interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    contact?: string;
    email?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

let scriptPromise: Promise<boolean> | null = null;

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export interface RazorpayCheckoutInput {
  amountInRupees: number;
  receipt: string;
  storeName: string;
  brandColor?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
}

export type RazorpayCheckoutOutcome =
  | { status: 'paid'; paymentId: string; razorpayOrderId: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string; code?: string };

export async function startRazorpayCheckout(
  input: RazorpayCheckoutInput
): Promise<RazorpayCheckoutOutcome> {
  const sdkLoaded = await loadRazorpayCheckoutScript();
  if (!sdkLoaded || !window.Razorpay) {
    return {
      status: 'error',
      code: 'SDK_LOAD_FAILED',
      message:
        'Unable to load Razorpay Checkout. Please check your internet connection and try again.',
    };
  }

  let orderPayload: {
    orderId?: string;
    amount?: number;
    currency?: string;
    keyId?: string;
    error?: string;
    message?: string;
  };
  try {
    const res = await fetch('/api/razorpay/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amountInRupees: Math.round(Number(input.amountInRupees) || 0),
        receipt: input.receipt,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
      }),
    });
    orderPayload = (await res.json().catch(() => ({}))) as typeof orderPayload;
    if (!res.ok || !orderPayload.orderId || !orderPayload.keyId) {
      return {
        status: 'error',
        code: orderPayload.error || `HTTP_${res.status}`,
        message:
          orderPayload.message ||
          'Payment gateway is temporarily unavailable. You may select Cash on Delivery (COD) if eligible.',
      };
    }
  } catch {
    return {
      status: 'error',
      code: 'NETWORK_ERROR',
      message: 'Network error connecting to payment server. Please try again.',
    };
  }

  const RazorpayCtor = window.Razorpay;
  const cleanPhone = input.customerPhone.replace(/\D/g, '').slice(-10);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (outcome: RazorpayCheckoutOutcome) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };

    try {
      const rzp = new RazorpayCtor({
        key: orderPayload.keyId!,
        amount: orderPayload.amount || Math.round(input.amountInRupees * 100),
        currency: orderPayload.currency || 'INR',
        name: input.storeName || 'ZIVOKAM',
        description: `Order Payment · ${input.receipt}`,
        order_id: orderPayload.orderId!,
        prefill: {
          name: input.customerName,
          ...(cleanPhone.length === 10 ? { contact: cleanPhone } : {}),
          ...(input.customerEmail ? { email: input.customerEmail } : {}),
        },
        theme: {
          color: /^#[0-9a-fA-F]{6}$/.test(input.brandColor || '')
            ? input.brandColor
            : '#ea580c',
        },
        handler: async (resp) => {
          try {
            const verifyRes = await fetch('/api/razorpay/verify-payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
              }),
            });
            const verifyJson = (await verifyRes.json().catch(() => ({}))) as {
              verified?: boolean;
              paymentId?: string;
              error?: string;
              message?: string;
            };
            if (!verifyRes.ok || !verifyJson.verified) {
              finish({
                status: 'error',
                code: verifyJson.error || 'VERIFY_FAILED',
                message:
                  verifyJson.message ||
                  'Payment verification failed. If deducted, Razorpay auto-refunds in 5–7 working days.',
              });
              return;
            }
            finish({
              status: 'paid',
              paymentId: verifyJson.paymentId || resp.razorpay_payment_id,
              razorpayOrderId: resp.razorpay_order_id,
            });
          } catch {
            finish({
              status: 'error',
              code: 'VERIFY_NETWORK_ERROR',
              message:
                'Unable to verify payment signature. Please contact store support with your payment ID.',
            });
          }
        },
        modal: {
          ondismiss: () => {
            finish({ status: 'cancelled' });
          },
        },
      });

      rzp.on('payment.failed', (failure) => {
        finish({
          status: 'error',
          code: 'PAYMENT_FAILED',
          message:
            failure?.error?.description ||
            'Payment failed or was declined. Please retry or choose another payment method.',
        });
      });

      rzp.open();
    } catch {
      finish({
        status: 'error',
        code: 'MODAL_OPEN_FAILED',
        message: 'Could not open payment window. Please try again or use Cash on Delivery.',
      });
    }
  });
}
