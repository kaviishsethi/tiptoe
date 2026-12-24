import type { ReactNode } from 'react';

const Icon = ({ children, weight = 1.75 }: { children: ReactNode; weight?: number }) => (
  <svg
    className="icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={weight}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const Tick = () => (
  <Icon weight={2.5}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);

export const Lock = ({ open = false }: { open?: boolean }) => (
  <Icon>
    <path d={open ? 'M8 10.5V7.8a4 4 0 0 1 7.7-1.5' : 'M8 10.5V7.8a4 4 0 0 1 8 0v2.7'} />
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
  </Icon>
);

export const Down = () => (
  <Icon weight={2}>
    <path d="M7 10l5 5 5-5" />
  </Icon>
);

export const Cross = () => (
  <Icon weight={2}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);

export const Invite = () => (
  <Icon>
    <circle cx="10" cy="8" r="3.5" />
    <path d="M3.5 20c.4-3.8 3-6 6.5-6s6.100 2.200 6.500 6M19 8v6M16 11h6" />
  </Icon>
);

export const Wallet = () => (
  <Icon>
    <path d="M4 17l5-5.500 4 3.500 7-8" />
    <path d="M15.500 7H20v4.500" />
  </Icon>
);

export const Bars = () => (
  <Icon>
    <path d="M5 20v-4M10 20v-7M15 20V9M20 20V4" />
  </Icon>
);

export const Pie = () => (
  <Icon>
    <path d="M12 3.500a8.500 8.500 0 1 0 8.500 8.500H12z" />
    <path d="M15.500 3.800a8.500 8.500 0 0 1 4.700 4.700h-4.700z" />
  </Icon>
);

/** The lock as strokes on a canvas, in a 100 by 100 box, for pressing into sand. */
export function drawLock(pen: CanvasRenderingContext2D) {
  pen.lineWidth = 11;
  pen.lineCap = pen.lineJoin = 'round';
  pen.stroke(new Path2D('M27 45V30a23 23 0 0 1 46 0v15'));
  pen.beginPath();
  pen.roundRect(5, 45, 90, 58, 12);
  pen.fill();
  pen.globalCompositeOperation = 'destination-out';
  pen.lineWidth = 9;
  pen.stroke(new Path2D('M50 68v12'));
}
