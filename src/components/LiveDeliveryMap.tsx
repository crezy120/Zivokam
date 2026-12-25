import React, { useMemo } from 'react';
import { Bike, CheckCircle2, Clock, Home, Navigation, Phone, Store } from 'lucide-react';
import type { Order, OrderStatus } from '../types/zhingat';

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'placed', label: 'Order Placed' },
  { key: 'confirmed', label: 'Accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'picked_up', label: 'Picked Up' },
  { key: 'out_for_delivery', label: 'On the Way' },
  { key: 'delivered', label: 'Delivered' },
];

// Route polyline points in a 680x360 SVG street map coordinate space
const ROUTE_POINTS = [
  { x: 118, y: 274 }, // Restaurant
  { x: 196, y: 274 },
  { x: 248, y: 222 },
  { x: 326, y: 222 },
  { x: 392, y: 158 },
  { x: 472, y: 158 },
  { x: 526, y: 106 },
  { x: 566, y: 106 }, // Customer Home
];

function interpolatePoint(progress: number) {
  const clamped = Math.max(0, Math.min(100, progress)) / 100;
  const totalSegments = ROUTE_POINTS.length - 1;
  const scaled = clamped * totalSegments;
  const idx = Math.min(totalSegments - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const a = ROUTE_POINTS[idx];
  const b = ROUTE_POINTS[idx + 1];
  return {
    x: a.x + (b.x - a.x) * localT,
    y: a.y + (b.y - a.y) * localT,
  };
}

function getActiveStepIndex(status: OrderStatus): number {
  if (status === 'ready') return 2;
  const idx = STEPS.findIndex((s) => s.key === status);
  return idx === -1 ? 0 : idx;
}

interface LiveDeliveryMapProps {
  order: Order;
  onSimulateNext?: () => void;
  onCallRider?: (phone: string) => void;
}

export function LiveDeliveryMap({ order, onSimulateNext, onCallRider }: LiveDeliveryMapProps) {
  const riderPos = useMemo(() => interpolatePoint(order.riderProgress), [order.riderProgress]);
  const fullPath = useMemo(
    () => ROUTE_POINTS.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' '),
    []
  );
  const completedPath = useMemo(() => {
    const clamped = Math.max(0, Math.min(100, order.riderProgress)) / 100;
    const totalSegments = ROUTE_POINTS.length - 1;
    const idx = Math.min(totalSegments - 1, Math.floor(clamped * totalSegments));
    const pts = ROUTE_POINTS.slice(0, idx + 1);
    return [...pts, riderPos].map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  }, [order.riderProgress, riderPos]);

  const activeIdx = getActiveStepIndex(order.status);
  const distanceKm = Math.max(0, ((100 - order.riderProgress) / 100) * 3.2).toFixed(1);
  const isDelivered = order.status === 'delivered';

  return (
    <div className="overflow-hidden rounded-xl border border-[#E6E2DC] bg-white">
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E2DC] px-5 py-4">
        <div>
          <p className="text-xs text-[#6B655E] tabular-nums">Order {order.orderNumber} · {order.restaurantName}</p>
          <h3 className="mt-0.5 text-lg font-semibold text-[#141210]">
            {isDelivered
              ? 'Delivered to your doorstep'
              : order.status === 'out_for_delivery'
              ? order.rider
                ? `${order.rider.name} is on the way`
                : 'Assigning rider soon'
              : order.status === 'picked_up'
              ? order.rider
                ? `${order.rider.name} picked up your order`
                : 'Order picked up · Assigning rider soon'
              : order.status === 'ready'
              ? order.rider
                ? `Food ready · ${order.rider.name} arriving for pickup`
                : 'Food ready · Assigning rider soon'
              : order.status === 'preparing' || order.status === 'confirmed'
              ? order.rider
                ? `Kitchen preparing · Rider ${order.rider.name} assigned`
                : 'Kitchen is preparing your food'
              : 'Waiting for restaurant confirmation'}
          </h3>
        </div>
        <div className="flex items-center gap-4">
          {!isDelivered && (
            <div className="text-right">
              <div className="flex items-center justify-end gap-1.5 text-xl font-bold text-[#D92B3A] tabular-nums font-mono">
                <Clock className="h-4 w-4" />
                <span>{order.etaMinutes} min</span>
              </div>
              <p className="text-xs text-[#6B655E] tabular-nums">{distanceKm} km away</p>
            </div>
          )}
          {isDelivered && (
            <div className="flex items-center gap-1.5 text-sm font-semibold text-[#15803D]">
              <CheckCircle2 className="h-4 w-4" />
              <span>Completed</span>
            </div>
          )}
        </div>
      </div>

      {/* Live Vector Street Map */}
      <div className="relative bg-[#EFECE5]">
        <svg
          viewBox="0 0 680 360"
          className="block h-[280px] w-full sm:h-[340px]"
          role="img"
          aria-label="Live delivery route map showing rider moving from restaurant to customer address"
        >
          {/* Base city blocks */}
          <rect width="680" height="360" fill="#ECEAE3" />

          {/* Parks / Green zones */}
          <path d="M 36 30 L 180 30 L 180 120 L 36 120 Z" rx="8" fill="#DCE5D4" />
          <path d="M 480 230 L 642 230 L 642 332 L 480 332 Z" fill="#DCE5D4" />
          <path d="M 276 42 L 386 42 L 386 108 L 276 108 Z" fill="#E0E8D9" />

          {/* Coastal water channel */}
          <path
            d="M 0 326 Q 160 310 290 342 T 680 320 L 680 360 L 0 360 Z"
            fill="#C9DCE8"
          />

          {/* Subtle building footprints */}
          <rect x="206" y="136" width="44" height="30" rx="3" fill="#E2DFD7" />
          <rect x="260" y="136" width="52" height="30" rx="3" fill="#E2DFD7" />
          <rect x="336" y="246" width="60" height="44" rx="3" fill="#E2DFD7" />
          <rect x="410" y="246" width="46" height="44" rx="3" fill="#E2DFD7" />
          <rect x="410" y="64" width="58" height="40" rx="3" fill="#E2DFD7" />
          <rect x="196" y="294" width="66" height="24" rx="3" fill="#E2DFD7" />
          <rect x="52" y="156" width="52" height="58" rx="3" fill="#E2DFD7" />
          <rect x="536" y="156" width="70" height="42" rx="3" fill="#E2DFD7" />

          {/* Secondary streets */}
          <g stroke="#F9F8F4" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
            <line x1="0" y1="106" x2="680" y2="106" />
            <line x1="0" y1="158" x2="680" y2="158" />
            <line x1="0" y1="222" x2="680" y2="222" />
            <line x1="0" y1="274" x2="680" y2="274" />
            <line x1="118" y1="0" x2="118" y2="332" />
            <line x1="248" y1="0" x2="248" y2="332" />
            <line x1="392" y1="0" x2="392" y2="332" />
            <line x1="526" y1="0" x2="526" y2="332" />
          </g>

          {/* Major avenues */}
          <g stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round">
            <path d="M 12 310 L 340 180 L 672 44" fill="none" />
            <path d="M 196 340 L 196 18" fill="none" />
            <path d="M 472 340 L 472 18" fill="none" />
          </g>

          {/* Street labels */}
          <g fill="#847D73" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="500">
            <text x="48" y="80">Pali Hill Park</text>
            <text x="515" y="284">Carter Gardens</text>
            <text x="128" y="214">Linking Road</text>
            <text x="398" y="150">Turner Ave</text>
            <text x="480" y="98">Waterfield Rd</text>
          </g>

          {/* Upcoming Route Path (dashed) */}
          <path
            d={fullPath}
            fill="none"
            stroke="#A8A196"
            strokeWidth="4"
            strokeDasharray="6 6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Active Remaining Animated Route */}
          {!isDelivered && (
            <path
              d={fullPath}
              fill="none"
              stroke="#D92B3A"
              strokeOpacity="0.28"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Completed Route Path */}
          <path
            d={completedPath}
            fill="none"
            stroke="#D92B3A"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Animated directional dashes */}
          {!isDelivered && (
            <path
              d={fullPath}
              fill="none"
              stroke="#D92B3A"
              strokeWidth="2"
              strokeDasharray="8 12"
              className="animate-route-dash"
            />
          )}

          {/* Restaurant Origin Pin */}
          <g transform="translate(118, 274)">
            <circle r="16" fill="#141210" stroke="#FFFFFF" strokeWidth="3" />
            <foreignObject x="-8" y="-8" width="16" height="16">
              <div className="flex h-full w-full items-center justify-center text-white">
                <Store className="h-3.5 w-3.5" />
              </div>
            </foreignObject>
            <rect x="-54" y="22" width="108" height="22" rx="4" fill="#141210" />
            <text
              x="0"
              y="36"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="10"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              {order.restaurantName.slice(0, 16)}
            </text>
          </g>

          {/* Customer Home Pin */}
          <g transform="translate(566, 106)">
            <circle r="16" fill="#15803D" stroke="#FFFFFF" strokeWidth="3" />
            <foreignObject x="-8" y="-8" width="16" height="16">
              <div className="flex h-full w-full items-center justify-center text-white">
                <Home className="h-3.5 w-3.5" />
              </div>
            </foreignObject>
            <rect x="-42" y="-42" width="84" height="22" rx="4" fill="#15803D" />
            <text
              x="0"
              y="-28"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="10"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Your Address
            </text>
          </g>

          {/* Live Rider Scooter Marker */}
          <g
            transform={`translate(${riderPos.x}, ${riderPos.y})`}
            style={{ transition: 'transform 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          >
            <circle r="24" fill="#D92B3A" fillOpacity="0.18" />
            <circle r="16" fill="#D92B3A" stroke="#FFFFFF" strokeWidth="3" />
            <foreignObject x="-9" y="-9" width="18" height="18">
              <div className="flex h-full w-full items-center justify-center text-white">
                <Bike className="h-4 w-4" />
              </div>
            </foreignObject>
          </g>
        </svg>

        {/* Subtle Map Overlay Control */}
        <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg border border-[#E6E2DC] bg-white/95 px-3 py-1.5 text-xs font-medium text-[#141210] shadow-sm">
          <Navigation className="h-3.5 w-3.5 text-[#D92B3A]" />
          <span className="tabular-nums">GPS Tracked · {order.riderProgress}% route complete</span>
        </div>

        {onSimulateNext && !isDelivered && (
          <button
            onClick={onSimulateNext}
            className="absolute bottom-3 right-3 rounded-lg bg-[#141210] px-3 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-[#2B2723] whitespace-nowrap cursor-pointer"
          >
            Advance rider step
          </button>
        )}
      </div>

      {/* Stepper Timeline */}
      <div className="border-b border-[#E6E2DC] px-5 py-4">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {STEPS.map((step, i) => {
            const done = i <= activeIdx;
            const current = i === activeIdx;
            return (
              <div key={step.key} className="flex flex-col gap-1.5">
                <div
                  className={`h-1.5 w-full rounded-full transition-colors ${
                    done ? 'bg-[#D92B3A]' : 'bg-[#E6E2DC]'
                  }`}
                />
                <span
                  className={`text-[11px] font-medium whitespace-nowrap truncate ${
                    current ? 'text-[#D92B3A] font-semibold' : done ? 'text-[#141210]' : 'text-[#847D73]'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Rider Info Footer */}
      {order.rider ? (
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F4F1EC] text-sm font-semibold text-[#141210]">
              {order.rider.name
                .split(' ')
                .map((w) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-semibold text-[#141210]">{order.rider.name}</p>
              <p className="text-xs text-[#6B655E]">
                {order.rider.vehicle}
              </p>
            </div>
          </div>
          <a
            href={`tel:${order.rider.phone.replace(/\s+/g, '')}`}
            onClick={() => onCallRider?.(order.rider!.phone)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E6E2DC] bg-[#FAF9F7] px-3.5 py-2 text-xs font-semibold text-[#141210] transition-colors hover:bg-[#F0ECE6] whitespace-nowrap"
          >
            <Phone className="h-3.5 w-3.5 text-[#D92B3A]" />
            <span>Call Rider ({order.rider.phone})</span>
          </a>
        </div>
      ) : !isDelivered && order.status !== 'cancelled' ? (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFBEB] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Bike className="h-4 w-4 text-[#B45309]" />
            <div>
              <p className="text-xs font-semibold text-[#92400E]">Assigning rider soon</p>
              <p className="text-[11px] text-[#B45309]">
                Rider name and contact number will appear here once assigned.
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
