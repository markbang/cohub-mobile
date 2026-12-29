import type { DisplayFocus, DisplayInputEvent } from "@neta-art/cohub";

export type Rect = { left: number; top: number; width: number; height: number };
export type Point = { x: number; y: number };
/** Local zoom: `scale` around the frame's origin, then shifted by `x`/`y` (in surface points). */
export type DisplayCamera = { scale: number; x: number; y: number };

export const FIT_CAMERA: DisplayCamera = { scale: 1, x: 0, y: 0 };
const MAX_SCALE = 8;
// Small movements need precision even on a desktop scaled down to phone width.
const TRACKPAD_GAIN = { base: 0.5, max: 2.5, from: 2, per: 8 } as const;
// macOS scrolls in pixels, others in wheel notches; the web client sends the same fractions.
const SCROLL_STEP = { notch: 1 / 20, fine: 1 / 500 } as const;

export function containedRect(box: Rect, width: number, height: number): Rect {
  if (width <= 0 || height <= 0 || box.width <= 0 || box.height <= 0) return box;
  const scale = Math.min(box.width / width, box.height / height);
  return { left: box.left + (box.width - width * scale) / 2, top: box.top + (box.height - height * scale) / 2, width: width * scale, height: height * scale };
}

/** The surface point under the camera, as a 0–1 point on the display; `null` off the display unless clamped. */
export function toDisplayPoint(x: number, y: number, content: Rect, camera: DisplayCamera, clamp = false): Point | null {
  if (content.width <= 0 || content.height <= 0) return null;
  const px = ((x - camera.x) / camera.scale - content.left) / content.width;
  const py = ((y - camera.y) / camera.scale - content.top) / content.height;
  if (clamp) return { x: unit(px), y: unit(py) };
  return px < 0 || px > 1 || py < 0 || py > 1 ? null : { x: px, y: py };
}

/** Where a display point lands on the surface under the camera. */
export function toSurfacePoint(point: Point, content: Rect, camera: DisplayCamera): Point {
  return { x: (content.left + point.x * content.width) * camera.scale + camera.x, y: (content.top + point.y * content.height) * camera.scale + camera.y };
}

function clampAxis(offset: number, scale: number, start: number, extent: number, frame: number) {
  const size = extent * scale;
  const origin = start * scale;
  if (size <= frame) return (frame - size) / 2 - origin;
  return Math.min(-origin, Math.max(frame - size - origin, offset));
}

export function clampCamera(camera: DisplayCamera, content: Rect, frame: { width: number; height: number }): DisplayCamera {
  const scale = Math.min(MAX_SCALE, Math.max(1, camera.scale));
  return { scale, x: clampAxis(camera.x, scale, content.left, content.width, frame.width), y: clampAxis(camera.y, scale, content.top, content.height, frame.height) };
}

export function zoomCamera(camera: DisplayCamera, factor: number, x: number, y: number, content: Rect, frame: { width: number; height: number }): DisplayCamera {
  const scale = Math.min(MAX_SCALE, Math.max(1, camera.scale * factor));
  const ratio = scale / camera.scale;
  return clampCamera({ scale, x: x - (x - camera.x) * ratio, y: y - (y - camera.y) * ratio }, content, frame);
}

/** Pans as far as the zoomed display allows and returns what is left, which scrolls the remote instead. */
export function panCamera(camera: DisplayCamera, dx: number, dy: number, content: Rect, frame: { width: number; height: number }) {
  const next = clampCamera({ ...camera, x: camera.x + dx, y: camera.y + dy }, content, frame);
  return { camera: next, rest: { dx: dx - (next.x - camera.x), dy: dy - (next.y - camera.y) } };
}

/** Keeps a zoomed camera on the trackpad cursor, with a margin so it never sits on the edge. */
export function followCamera(camera: DisplayCamera, point: Point, content: Rect, frame: { width: number; height: number }, margin = 48): DisplayCamera {
  if (camera.scale <= 1.001) return camera;
  const at = toSurfacePoint(point, content, camera);
  const shift = (value: number, extent: number) => value < margin ? margin - value : value > extent - margin ? extent - margin - value : 0;
  return clampCamera({ ...camera, x: camera.x + shift(at.x, frame.width), y: camera.y + shift(at.y, frame.height) }, content, frame);
}

export function hitsField(point: Point, focus: DisplayFocus): boolean {
  const [x, y, width, height] = focus.bounds;
  const slop = 0.01;
  return point.x >= x - slop && point.x <= x + width + slop && point.y >= y - slop && point.y <= y + height + slop;
}

/** Keep the focused field readable above the phone keyboard, without zooming out of a user's crop. */
export function revealField(camera: DisplayCamera, focus: DisplayFocus, content: Rect, frame: { width: number; height: number }): DisplayCamera {
  const [x, y, width, height] = focus.bounds;
  if (!content.width || !content.height || !frame.width || !frame.height) return camera;
  const fit = width > 0 ? (frame.width - 32) / (width * content.width) : MAX_SCALE;
  const readable = height > 0 ? 36 / (height * content.height) : camera.scale;
  const scale = Math.min(MAX_SCALE, Math.max(camera.scale, Math.min(fit, readable)));
  const center = toSurfacePoint({ x: x + width / 2, y: y + height / 2 }, content, FIT_CAMERA);
  return clampCamera({ scale, x: frame.width / 2 - center.x * scale, y: frame.height / 2 - center.y * scale }, content, frame);
}

export function moveCursor(from: Point, dx: number, dy: number, content: Rect, camera: DisplayCamera): Point {
  const { base, max, from: start, per } = TRACKPAD_GAIN;
  const gain = Math.min(max, base + Math.max(0, (Math.hypot(dx, dy) - start) / per));
  const width = content.width * camera.scale;
  const height = content.height * camera.scale;
  if (width <= 0 || height <= 0) return from;
  return { x: unit(from.x + (dx * gain) / width), y: unit(from.y + (dy * gain) / height) };
}

/**
 * Collects two-finger scrolling in display fractions and releases whole steps, so slow drags still
 * scroll and fast ones never exceed the protocol's range.
 */
export function createScrollAccumulator(fine: () => boolean) {
  let pending = { dx: 0, dy: 0 };
  return {
    add(dx: number, dy: number, content: Rect, camera: DisplayCamera) {
      const width = content.width * camera.scale;
      const height = content.height * camera.scale;
      if (width <= 0 || height <= 0) return null;
      // Content follows the fingers, so the wheel turns the other way.
      pending = { dx: pending.dx - dx / width, dy: pending.dy - dy / height };
      const step = fine() ? SCROLL_STEP.fine : SCROLL_STEP.notch;
      const take = (value: number) => Math.trunc(value / step) * step;
      const out = { dx: take(pending.dx), dy: take(pending.dy) };
      pending = { dx: pending.dx - out.dx, dy: pending.dy - out.dy };
      if (!out.dx && !out.dy) return null;
      return { dx: Math.max(-1, Math.min(1, out.dx)), dy: Math.max(-1, Math.min(1, out.dy)) };
    },
    reset() {
      pending = { dx: 0, dy: 0 };
    },
  };
}

export const DISPLAY_MODIFIERS = ["Control", "Alt", "Shift", "Meta"] as const;
export type DisplayModifier = (typeof DISPLAY_MODIFIERS)[number];

/** Presses `keys` (or a click) with the modifiers held, then releases them in reverse. */
export function withModifiers(modifiers: readonly DisplayModifier[], events: DisplayInputEvent[]): DisplayInputEvent[] {
  const ordered = DISPLAY_MODIFIERS.filter((key) => modifiers.includes(key));
  return [
    ...ordered.map((key): DisplayInputEvent => ({ type: "key", action: "down", key })),
    ...events,
    ...[...ordered].reverse().map((key): DisplayInputEvent => ({ type: "key", action: "up", key })),
  ];
}

export function click(point: Point, button: "primary" | "secondary" = "primary"): DisplayInputEvent[] {
  return [
    { type: "pointer", action: "move", ...point },
    { type: "pointer", action: "down", ...point, button },
    { type: "pointer", action: "up", ...point, button },
  ];
}

const TEXT_PIECE = 512;

/** Text in protocol-sized pieces; a shortcut (a single character with modifiers) is a key press instead. */
export function typedEvents(text: string, modifiers: readonly DisplayModifier[]): DisplayInputEvent[] {
  const chars = [...text];
  if (modifiers.length > 0 && chars.length === 1) return withModifiers(modifiers, [{ type: "key", action: "press", key: chars[0].toLowerCase() }]);
  const events: DisplayInputEvent[] = [];
  for (let index = 0; index < chars.length; index += TEXT_PIECE) events.push({ type: "text", text: chars.slice(index, index + TEXT_PIECE).join("") });
  return events;
}

function unit(value: number) {
  return Math.min(1, Math.max(0, value));
}
