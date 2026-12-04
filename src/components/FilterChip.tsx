import { createContext, use, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Pressable, Text, View, type LayoutRectangle, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, type SharedValue } from "react-native-reanimated";
import { AppIcon } from "@/src/ui";
import { springs } from "@/src/motion";
import { MAX_FONT_SCALE } from "@/src/theme";

type FilterChipProps = {
  label: string;
  icon?: ComponentProps<typeof AppIcon>["name"];
  /** A count or window shown after the label, e.g. "3" or "24h". */
  suffix?: string;
  /** Spoken in place of the suffix when the short form needs explaining. */
  suffixLabel?: string;
  selected: boolean;
  onPress: () => void;
};

type ChipEntry = { rect: LayoutRectangle | null; selected: boolean };
type ChipGroup = {
  rects: ReadonlyMap<string, LayoutRectangle>;
  /** The selection capsule's edges in the group's coordinates; both 0 while nothing is selected. */
  left: SharedValue<number>;
  right: SharedValue<number>;
  update: (id: string, entry: Partial<ChipEntry> | null) => void;
};
const ChipGroupContext = createContext<ChipGroup | null>(null);

/**
 * A row of single-choice chips sharing one selection capsule. The capsule slides from the old chip to the new
 * one, its leading edge first, and each label turns to the accent foreground as the capsule covers it.
 * Chips must be direct children; the group is the row itself, so give it the row's layout classes.
 */
export function FilterChipGroup({ children, className, style }: { children: ReactNode; className?: string; style?: StyleProp<ViewStyle> }) {
  const [entries, setEntries] = useState<ReadonlyMap<string, ChipEntry>>(() => new Map());
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  const update = useCallback((id: string, entry: Partial<ChipEntry> | null) => setEntries((current) => {
    const next = new Map(current);
    if (entry === null) { next.delete(id); return next; }
    const previous = current.get(id) ?? { rect: null, selected: false };
    const merged = { ...previous, ...entry };
    if (merged.selected === previous.selected && sameRect(merged.rect, previous.rect)) return current;
    next.set(id, merged);
    return next;
  }), []);
  const rects = useMemo(() => new Map([...entries].flatMap(([id, entry]) => entry.rect ? [[id, entry.rect] as const] : [])), [entries]);
  const selectedId = [...entries].find(([, entry]) => entry.selected)?.[0] ?? null;
  const target = selectedId ? rects.get(selectedId) ?? null : null;

  const placed = useRef<{ id: string; x: number } | null>(null);
  useEffect(() => {
    const from = placed.current;
    if (!selectedId || !target) {
      placed.current = null;
      left.set(0);
      right.set(0);
      return;
    }
    placed.current = { id: selectedId, x: target.x };
    // A first placement or a chip that resized re-seats the capsule; only a change of choice slides.
    if (!from || from.id === selectedId) {
      left.set(target.x);
      right.set(target.x + target.width);
      return;
    }
    const forward = target.x > from.x;
    left.set(withSpring(target.x, forward ? springs.indicatorTrail : springs.indicator));
    right.set(withSpring(target.x + target.width, forward ? springs.indicator : springs.indicatorTrail));
  }, [left, right, selectedId, target]);

  const capsuleStyle = useAnimatedStyle(() => ({ width: Math.max(0, right.get() - left.get()), transform: [{ translateX: left.get() }] }));
  const group = useMemo(() => ({ rects, left, right, update }), [left, rects, right, update]);
  return <View accessibilityRole="tablist" className={className} style={style}>
    {[...rects].map(([id, rect]) => <View key={id} pointerEvents="none" className="absolute rounded-full bg-surface" style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }} />)}
    {target ? <Animated.View pointerEvents="none" className="absolute left-0 rounded-full bg-accent" style={[{ top: target.y, height: target.height }, capsuleStyle]} /> : null}
    <ChipGroupContext value={group}>{children}</ChipGroupContext>
  </View>;
}

function sameRect(a: LayoutRectangle | null, b: LayoutRectangle | null) {
  return a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);
}

export function FilterChip(props: FilterChipProps) {
  const group = use(ChipGroupContext);
  return group ? <GroupedChip {...props} group={group} /> : <StandaloneChip {...props} />;
}

function StandaloneChip({ label, icon, suffix, suffixLabel, selected, onPress }: FilterChipProps) {
  // The compact capsule sits inside a full-sized touch target and can grow with text.
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={suffix ? `${label}, ${suffixLabel ?? suffix}` : label}
      accessibilityState={{ selected }}
      onPress={onPress}
      className="min-h-12 min-w-12 justify-center"
    >
      {({ pressed }) => (
        <View className={`min-h-9 flex-row items-center justify-center gap-2 overflow-hidden rounded-full px-4 py-1 ${selected ? pressed ? "bg-accent-pressed" : "bg-accent" : pressed ? "bg-surface-pressed" : "bg-surface"}`}>
          {icon ? <AppIcon name={icon} size={14} tone={selected ? "onAccent" : "muted"} /> : null}
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.control} className={`text-subhead font-semibold ${selected ? "text-on-accent" : "text-fg-secondary"}`}>{label}</Text>
          {suffix ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE.control} className={`text-caption tabular-nums ${selected ? "text-on-accent" : "text-fg-faint"}`}>{suffix}</Text> : null}
        </View>
      )}
    </Pressable>
  );
}

/** A chip whose capsule the group draws; it reports where its capsule sits and fades its accent label over the plain one. */
function GroupedChip({ label, icon, suffix, suffixLabel, selected, onPress, group }: FilterChipProps & { group: ChipGroup }) {
  const id = useId();
  const { update, left, right } = group;
  const rect = group.rects.get(id) ?? null;
  const target = useRef<LayoutRectangle | null>(null);
  const capsule = useRef<LayoutRectangle | null>(null);
  const report = () => {
    if (target.current && capsule.current) update(id, { rect: { x: target.current.x + capsule.current.x, y: target.current.y + capsule.current.y, width: capsule.current.width, height: capsule.current.height } });
  };
  useLayoutEffect(() => { update(id, { selected }); }, [id, selected, update]);
  useEffect(() => () => update(id, null), [id, update]);
  const x = rect?.x ?? 0;
  const width = rect?.width ?? 0;
  const coverage = useDerivedValue(() => {
    if (width <= 0) return selected ? 1 : 0;
    const covered = Math.min(right.get(), x + width) - Math.max(left.get(), x);
    return Math.min(1, Math.max(0, covered / width));
  });
  const plainStyle = useAnimatedStyle(() => ({ opacity: 1 - coverage.get() }));
  const accentStyle = useAnimatedStyle(() => ({ opacity: coverage.get() }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={suffix ? `${label}, ${suffixLabel ?? suffix}` : label}
      accessibilityState={{ selected }}
      onPress={onPress}
      onLayout={(event) => { target.current = event.nativeEvent.layout; report(); }}
      className="min-h-12 min-w-12 justify-center"
    >
      {({ pressed }) => (
        // Until the group has drawn this capsule, the chip draws its own.
        <View onLayout={(event) => { capsule.current = event.nativeEvent.layout; report(); }} className={`min-h-9 flex-row items-center justify-center gap-2 overflow-hidden rounded-full px-4 py-1 ${!rect ? selected ? "bg-accent" : "bg-surface" : pressed && !selected ? "bg-surface-pressed" : ""}`}>
          <Animated.View className="flex-row items-center justify-center gap-2" style={plainStyle}>
            <ChipContent label={label} icon={icon} suffix={suffix} onAccent={false} />
          </Animated.View>
          {/* Centered across the full capsule width (without re-applying px-4) so Android pixel rounding never wraps short labels like "All". */}
          <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="absolute inset-0 flex-row items-center justify-center gap-2" style={accentStyle}>
            <ChipContent label={label} icon={icon} suffix={suffix} onAccent />
          </Animated.View>
        </View>
      )}
    </Pressable>
  );
}

function ChipContent({ label, icon, suffix, onAccent }: { label: string; icon?: FilterChipProps["icon"]; suffix?: string; onAccent: boolean }) {
  return <>
    {icon ? <AppIcon name={icon} size={14} tone={onAccent ? "onAccent" : "muted"} /> : null}
    <Text maxFontSizeMultiplier={MAX_FONT_SCALE.control} className={`text-subhead font-semibold ${onAccent ? "text-on-accent" : "text-fg-secondary"}`}>{label}</Text>
    {suffix ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE.control} className={`text-caption tabular-nums ${onAccent ? "text-on-accent" : "text-fg-faint"}`}>{suffix}</Text> : null}
  </>;
}
