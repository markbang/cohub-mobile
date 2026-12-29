import type { DisplayFocus, DisplayInputEvent } from "@neta-art/cohub";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { clampCamera, click, containedRect, createScrollAccumulator, FIT_CAMERA, followCamera, moveCursor, panCamera, revealField, toDisplayPoint, toSurfacePoint, withModifiers, zoomCamera, type DisplayCamera, type DisplayModifier, type Point, type Rect } from "@/src/data/display-control";
import { createDisplayTouch, type DisplayTouch, type DisplayTouchIntent, type DisplayTouchMode } from "@/src/data/display-touch";
import { DisplayVideo, type VideoProps } from "@/src/platform/display-video";
import { haptics } from "@/src/platform/haptics";

export type DisplayControls = {
  toggleZoom: () => void;
  click: (button: "primary" | "secondary") => void;
  wheel: (dy: number) => void;
};

type Props = VideoProps & {
  width: number;
  height: number;
  mode: DisplayTouchMode;
  controllable: boolean;
  /** macOS scrolls in pixels; the others in wheel notches. */
  fineScroll: boolean;
  modifiers: readonly DisplayModifier[];
  onModifiersUsed: () => void;
  send: (events: DisplayInputEvent[]) => void;
  accessibilityLabel: string;
  onZoomChange: (zoomed: boolean) => void;
  onGestureStart: () => void;
  onTap: (point: Point) => void;
  field: DisplayFocus | null;
  controlsRef: RefObject<DisplayControls | null>;
};

const keysDown = (keys: readonly DisplayModifier[]) => keys.map((key): DisplayInputEvent => ({ type: "key", action: "down", key }));
const keysUp = (keys: readonly DisplayModifier[]) => [...keys].reverse().map((key): DisplayInputEvent => ({ type: "key", action: "up", key }));

const CURSOR_PATH = "M1 1 L1 17 L5.5 12.8 L8.6 19.6 L11.4 18.4 L8.4 11.7 L14.4 11.7 Z";

export function RemoteDisplay({ stream, onSize, width, height, mode, controllable, fineScroll, modifiers, onModifiersUsed, send, accessibilityLabel, onZoomChange, controlsRef, onGestureStart, onTap, field }: Props) {
  const surfaceRef = useRef<View>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const origin = useRef({ x: 0, y: 0 });
  const camera = useSharedValue<DisplayCamera>(FIT_CAMERA);
  const pointer = useSharedValue<Point>({ x: 0.5, y: 0.5 });
  const beforeReveal = useRef<DisplayCamera | null>(null);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const content = useMemo<Rect>(() => containedRect({ left: 0, top: 0, width: box.width, height: box.height }, width, height), [box.height, box.width, height, width]);

  // Touch callbacks read the latest values without rebuilding the touch machine each render.
  const live = useRef({ camera: FIT_CAMERA, cursor: { x: 0.5, y: 0.5 }, content, box, mode, modifiers, controllable, fineScroll, send, onModifiersUsed, onTap });
  useLayoutEffect(() => {
    Object.assign(live.current, { content, box, mode, modifiers, controllable, fineScroll, send, onModifiersUsed, onTap });
  }, [box, content, controllable, fineScroll, mode, modifiers, onModifiersUsed, onTap, send]);
  const setCamera = useCallback((next: DisplayCamera) => {
    const prev = live.current.camera;
    if (next.x === prev.x && next.y === prev.y && next.scale === prev.scale) return;
    live.current.camera = next;
    camera.set(next);
    if ((prev.scale > 1.001) !== (next.scale > 1.001)) onZoomChange(next.scale > 1.001);
  }, [camera, onZoomChange]);
  const setCursor = useCallback((next: Point) => { live.current.cursor = next; pointer.set(next); }, [pointer]);

  useLayoutEffect(() => { onZoomChange(false); }, [onZoomChange]);

  useEffect(() => {
    const { camera: view, cursor } = live.current;
    const next = clampCamera(!field && beforeReveal.current ? beforeReveal.current : view, content, box);
    setCamera(mode === "trackpad" ? followCamera(next, cursor, content, box) : next);
    if (!field) {
      beforeReveal.current = null;
      return;
    }
    // Wait for the phone keyboard to finish resizing the surface before revealing the field.
    revealTimer.current = setTimeout(() => {
      beforeReveal.current ??= live.current.camera;
      setCamera(revealField(live.current.camera, field, content, box));
    }, 250);
    return () => clearTimeout(revealTimer.current);
  }, [box, content, field, mode, setCamera]);

  const touch = useRef<DisplayTouch | null>(null);
  useLayoutEffect(() => {
    let pressed = false;
    let dragged = false;
    let heldModifiers: DisplayModifier[] = [];
    const scroll = createScrollAccumulator(() => live.current.fineScroll);
    const at = (x: number, y: number, clamp = false) => toDisplayPoint(x, y, live.current.content, live.current.camera, clamp);
    const takeModifiers = () => {
      const held = [...live.current.modifiers];
      if (held.length) live.current.onModifiersUsed();
      return held;
    };
    // A view-only display still zooms and pans here; only its input is dropped.
    const emit = (events: DisplayInputEvent[]) => { if (live.current.controllable) live.current.send(events); };
    const handle = (intent: DisplayTouchIntent) => {
      const { content: rect, box: frameBox } = live.current;
      switch (intent.type) {
        case "press": {
          const point = at(intent.x, intent.y);
          pressed = point !== null;
          dragged = false;
          if (!point) return;
          heldModifiers = takeModifiers();
          emit([
            ...keysDown(heldModifiers),
            { type: "pointer", action: "move", ...point },
            { type: "pointer", action: "down", ...point, button: "primary" },
          ]);
          return;
        }
        case "drag": {
          dragged = true;
          const point = pressed ? at(intent.x, intent.y, true) : null;
          if (point) emit([{ type: "pointer", action: "move", ...point }]);
          return;
        }
        case "release": {
          if (!pressed) return;
          pressed = false;
          const point = at(intent.x, intent.y, true);
          emit([
            point ? { type: "pointer", action: "up", ...point, button: "primary" } : { type: "pointer", action: "cancel", x: 0, y: 0 },
            ...keysUp(heldModifiers),
          ]);
          heldModifiers = [];
          if (point) {
            setCursor(point);
            if (!dragged) live.current.onTap(point);
          }
          return;
        }
        case "cancel":
          if (!pressed) return;
          pressed = false;
          emit([{ type: "pointer", action: "cancel", x: 0, y: 0 }, ...keysUp(heldModifiers)]);
          heldModifiers = [];
          return;
        case "move": {
          const next = moveCursor(live.current.cursor, intent.dx, intent.dy, rect, live.current.camera);
          setCursor(next);
          setCamera(followCamera(live.current.camera, next, rect, frameBox));
          emit([{ type: "pointer", action: "move", ...next }]);
          return;
        }
        case "tap":
          emit(withModifiers(takeModifiers(), click(live.current.cursor)));
          live.current.onTap(live.current.cursor);
          return;
        case "hold":
          haptics.longPress();
          heldModifiers = takeModifiers();
          emit([...keysDown(heldModifiers), { type: "pointer", action: "down", ...live.current.cursor, button: "primary" }]);
          return;
        case "drop":
          emit([{ type: "pointer", action: "up", ...live.current.cursor, button: "primary" }, ...keysUp(heldModifiers)]);
          heldModifiers = [];
          return;
        case "secondary": {
          const point = live.current.mode === "trackpad" ? live.current.cursor : at(intent.x, intent.y);
          if (!point) return;
          haptics.longPress();
          emit(withModifiers(takeModifiers(), click(point, "secondary")));
          return;
        }
        case "pinch": {
          clearTimeout(revealTimer.current);
          if (intent.zoom || live.current.mode === "touch") beforeReveal.current = null;
          if (intent.zoom) {
            const zoomed = zoomCamera(live.current.camera, intent.scale, intent.x, intent.y, rect, frameBox);
            setCamera(panCamera(zoomed, intent.dx, intent.dy, rect, frameBox).camera);
            return;
          }
          // Two fingers pan a zoomed frame first, as a photo does; what is left scrolls the computer.
          const trackpad = live.current.mode === "trackpad";
          let rest = { dx: intent.dx, dy: intent.dy };
          if (!trackpad) {
            const panned = panCamera(live.current.camera, intent.dx, intent.dy, rect, frameBox);
            setCamera(panned.camera);
            rest = panned.rest;
          }
          const point = trackpad ? live.current.cursor : at(intent.x, intent.y, true);
          const step = point && scroll.add(rest.dx, rest.dy, rect, live.current.camera);
          if (point && step) emit([{ type: "scroll", ...point, ...(step.dx ? { dx: step.dx } : {}), ...(step.dy ? { dy: step.dy } : {}) }]);
          return;
        }
        case "settle":
          if (live.current.mode === "trackpad") setCamera(followCamera(live.current.camera, live.current.cursor, rect, frameBox));
          scroll.reset();
          return;
      }
    };
    const created = createDisplayTouch({ mode: () => live.current.mode, emit: (intent) => {
      if (live.current.controllable || intent.type === "pinch" || intent.type === "settle") handle(intent);
    } });
    touch.current = created;
    controlsRef.current = {
      toggleZoom() {
        clearTimeout(revealTimer.current);
        beforeReveal.current = null;
        const { camera: view, cursor, content: rect, box: frame } = live.current;
        const center = toSurfacePoint(cursor, rect, view);
        setCamera(view.scale > 1.001 ? FIT_CAMERA : zoomCamera(view, 2, center.x, center.y, rect, frame));
      },
      click(button) {
        if (button === "primary") handle({ type: "tap" });
        else handle({ type: "secondary", x: 0, y: 0 });
      },
      wheel(dy) {
        emit([{ type: "scroll", ...live.current.cursor, dy }]);
      },
    };
    return () => {
      created.dispose();
      touch.current = null;
      controlsRef.current = null;
    };
  }, [controlsRef, setCamera, setCursor]);

  const local = (event: GestureResponderEvent) => event.nativeEvent.changedTouches.map((item) => ({ id: Number(item.identifier), x: item.pageX - origin.current.x, y: item.pageY - origin.current.y, at: item.timestamp }));
  const onLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setBox({ width: w, height: h });
    surfaceRef.current?.measureInWindow((x, y) => { origin.current = { x, y }; });
  };

  const stageStyle = useAnimatedStyle(() => {
    const { scale, x, y } = camera.get();
    return { transform: [{ translateX: x }, { translateY: y }, { scale }] };
  });
  const pointerStyle = useAnimatedStyle(() => {
    const point = pointer.get();
    const { scale, x, y } = camera.get();
    const tipX = (content.left + point.x * content.width) * scale + x;
    const tipY = (content.top + point.y * content.height) * scale + y;
    // Keep the hotspot accurate when the arrow would otherwise disappear off the edge.
    return { transform: [
      { translateX: tipX - 1 }, { translateY: tipY - 1 },
      { scaleX: tipX > box.width - 20 ? -1 : 1 }, { scaleY: tipY > box.height - 26 ? -1 : 1 },
    ] };
  });

  return <View
    ref={surfaceRef}
    onLayout={onLayout}
    accessible
    accessibilityLabel={accessibilityLabel}
    // design-system: the remote screen sits on black in every theme, as video does.
    style={{ flex: 1, overflow: "hidden", backgroundColor: "#000000" }}
    onStartShouldSetResponder={() => true}
    onMoveShouldSetResponder={() => true}
    onResponderTerminationRequest={() => false}
    onTouchStart={(event) => {
      onGestureStart();
      for (const item of local(event)) touch.current?.down(item.id, item.x, item.y, item.at);
    }}
    onTouchMove={(event) => touch.current?.move(local(event))}
    onTouchEnd={(event) => { for (const item of local(event)) touch.current?.up(item.id, item.x, item.y, item.at); }}
    onTouchCancel={(event) => { for (const item of local(event)) touch.current?.cancel(item.id); }}
  >
    <Animated.View pointerEvents="none" style={[{ position: "absolute", inset: 0, transformOrigin: "top left" }, stageStyle]}>
      <View style={{ position: "absolute", ...content }}>
        <DisplayVideo stream={stream} onSize={onSize} />
      </View>
    </Animated.View>
    {mode === "trackpad" && controllable ? <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, transformOrigin: [1, 1, 0] }, pointerStyle]}>
      {/* design-system: a cursor is white with a black edge on any screen, as the system's is. */}
      <Svg width={20} height={26} viewBox="0 0 16 21"><Path d={CURSOR_PATH} fill="#FFFFFF" stroke="#000000" strokeWidth={1.2} strokeLinejoin="round" /></Svg>
    </Animated.View> : null}
  </View>;
}
