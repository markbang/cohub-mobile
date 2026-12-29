import type { DisplayFocus } from "@neta-art/cohub";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { useTranslation } from "@/src/i18n";
import { hitsField, type DisplayModifier, type Point } from "@/src/data/display-control";
import type { DisplayTouchMode } from "@/src/data/display-touch";
import { useToast } from "./Toast";

const MODE_KEY = "cohub:mobile:desktop-pointer-mode";

export function useDisplayInput(controllable: boolean, desktop: boolean, focus: DisplayFocus | null) {
  const { t } = useTranslation();
  const toast = useToast();
  const [preferred, setPreferred] = useState<DisplayTouchMode | null>(null);
  const [keyboard, setKeyboard] = useState<"manual" | "auto" | null>(null);
  const [modifiers, setModifiers] = useState<DisplayModifier[]>([]);
  const [lastTap, setLastTap] = useState<{ point: Point; at: number } | null>(null);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(MODE_KEY).then((saved) => {
      if (active && (saved === "touch" || saved === "trackpad")) setPreferred((mode) => mode ?? saved);
    }).catch(() => { if (active) toast({ title: t("display.mode.loadFailed") }); });
    return () => { active = false; };
  }, [t, toast]);

  const changeMode = (next: DisplayTouchMode) => {
    setPreferred(next);
    void AsyncStorage.setItem(MODE_KEY, next).catch(() => toast({ title: t("display.mode.saveFailed") }));
  };
  const closeKeyboard = () => {
    setLastTap(null);
    setKeyboard(null);
    setModifiers([]);
  };
  const beginGesture = () => { if (lastTap) setLastTap(null); };
  const tap = (point: Point) => {
    if (!keyboard) setLastTap({ point, at: Date.now() });
  };
  if (!controllable && (keyboard || lastTap || modifiers.length)) closeKeyboard();

  // Wait out a double click before moving the screen, and only follow focus near our own tap.
  useEffect(() => {
    if (keyboard === "auto" && !focus) {
      const timer = setTimeout(closeKeyboard, 400);
      return () => clearTimeout(timer);
    }
    if (keyboard || !focus || !lastTap || !hitsField(lastTap.point, focus)) return;
    const age = Date.now() - lastTap.at;
    if (age > 1500) return;
    const timer = setTimeout(() => setKeyboard("auto"), Math.max(0, 300 - age));
    return () => clearTimeout(timer);
  }, [focus, keyboard, lastTap]);

  const mode: DisplayTouchMode = controllable && desktop ? preferred ?? "trackpad" : "touch";
  return { mode, changeMode, beginGesture, tap, modifiers, setModifiers, keyboardOpen: controllable && !!keyboard, openKeyboard: () => setKeyboard("manual"), closeKeyboard };
}
