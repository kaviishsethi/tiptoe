import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createSand, type SandScene } from '../lib/sand.ts';
import { drawPrint } from './Print.tsx';

export interface SandFrame {
  width: number;
  height: number;
  /** How far down its positioned ancestor the sand starts. */
  top: number;
  /** Milliseconds since the sand was first seen. */
  time: number;
  /** Where the pointer is, eased so the light has some weight. Null until it has been here. */
  pointer: { x: number; y: number } | null;
  /** True for people who asked for less motion: show everything where it ends up. */
  still: boolean;
}

interface SandProps {
  /** The scene for this moment. `moving` asks for another frame. */
  scene: (frame: SandFrame) => SandScene & { moving?: boolean };
}

/** Where the mouse is in the window, eased. Shared, so that patches of sand which meet agree about the light. */
const mouse = { target: { x: 0, y: 0 }, at: null as { x: number; y: number } | null, eased: 0, moving: false };

function followMouse(now: number) {
  if (!mouse.at || now === mouse.eased) return;
  mouse.eased = now;
  const [dx, dy] = [mouse.target.x - mouse.at.x, mouse.target.y - mouse.at.y];
  mouse.moving = Math.hypot(dx, dy) > 0.5;
  mouse.at = mouse.moving ? { x: mouse.at.x + dx * 0.12, y: mouse.at.y + dy * 0.12 } : { ...mouse.target };
}

/** Lit sand filling its parent. It only draws when something in it changes, and never off screen. */
export function Sand({ scene }: SandProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(scene);
  const wake = useRef(() => {});
  // The browser may take the graphics context back. A fresh canvas is the clean way to start again.
  const [attempt, setAttempt] = useState(0);

  useLayoutEffect(() => {
    latest.current = scene;
    wake.current();
  });

  useEffect(() => {
    const surface = canvas.current!;
    const parent = surface.parentElement!;
    const sand = createSand(surface, drawPrint);
    const flat = sand ? null : surface.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let [width, height] = [0, 0];
    let seen = false;
    let started: number | null = null;
    let request = 0;
    /** The mouse has been over this sand, or over the beach it is part of. */
    let pointed = false;

    function frame(now: number) {
      request = 0;
      if (!seen || width === 0) return;
      started ??= now;
      followMouse(now);
      const box = surface.getBoundingClientRect();
      const pointer = pointed && mouse.at ? { x: mouse.at.x - box.left, y: mouse.at.y - box.top } : null;
      const { offsetTop: top } = parent;
      const next = latest.current({ width, height, top, time: now - started, pointer, still: still.matches });
      if (sand) sand.draw(next, width, height);
      else if (flat) paintFlat(flat, next, width, height);
      if ((pointed && mouse.moving) || next.moving) ask();
    }
    const ask = () => {
      request ||= requestAnimationFrame(frame);
    };
    wake.current = ask;

    const size = new ResizeObserver(([entry]) => {
      ({ width, height } = entry!.contentRect);
      ask();
    });
    size.observe(surface);
    const view = new IntersectionObserver(([entry]) => {
      seen = entry!.isIntersecting;
      if (seen) ask();
    });
    view.observe(surface);
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || still.matches) return;
      mouse.target = { x: event.clientX, y: event.clientY };
      mouse.at ??= { ...mouse.target };
      pointed = true;
      ask();
    };
    // Scrolling moves the sand under a mouse that is standing still.
    const slide = () => {
      if (pointed) ask();
    };
    const field = surface.closest<HTMLElement>('.beach') ?? parent;
    field.addEventListener('pointermove', move);
    addEventListener('scroll', slide, { passive: true });
    const lost = () => setAttempt((count) => count + 1);
    surface.addEventListener('webglcontextlost', lost);

    return () => {
      cancelAnimationFrame(request);
      size.disconnect();
      view.disconnect();
      field.removeEventListener('pointermove', move);
      removeEventListener('scroll', slide);
      surface.removeEventListener('webglcontextlost', lost);
      wake.current = () => {};
    };
  }, [attempt]);

  return <canvas key={attempt} ref={canvas} className="sand" aria-hidden="true" />;
}

/** Plain prints on a plain ground, for browsers without WebGL. */
function paintFlat(pen: CanvasRenderingContext2D, scene: SandScene, width: number, height: number) {
  pen.canvas.width = width;
  pen.canvas.height = height;
  pen.fillStyle = scene.hour > 0.85 ? '#2a0b13' : '#f8e8dc';
  pen.fillRect(0, 0, width, height);
  for (const { x, y, size, turn, left, depth, ink } of scene.prints) {
    if (depth <= 0) continue;
    const scale = size / 100;
    pen.save();
    pen.translate(x, y);
    pen.rotate((turn * Math.PI) / 180);
    pen.scale(left ? scale : -scale, scale);
    pen.translate(-47, -53.8);
    pen.fillStyle = ink > 0.5 ? '#f04e30' : '#00000018';
    drawPrint(pen);
    pen.restore();
  }
}

/** A step landing: 0 before it, 1 once settled, a touch deeper than that on impact. */
export function press(time: number, starts: number): { depth: number; wave: number } {
  const t = (time - starts) / 260;
  if (t <= 0) return { depth: 0, wave: 0 };
  const depth = t < 1 ? 1.12 * (1 - (1 - t) ** 3) : 1 + 0.12 * Math.exp(-(t - 1) * 3);
  return { depth, wave: Math.min(1, Math.max(0.001, (time - starts - 80) / 900)) };
}

/** How long after it starts a step is completely at rest. */
export const PRESS_TIME = 1300;
