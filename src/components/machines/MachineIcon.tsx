import { View } from "react-native";
import { AppIcon } from "@/src/ui";

/** A machine's neutral monitor tile with the same green dot a shared display carries while serving. */
export function MachineIcon({ online, size = 40 }: { online: boolean; size?: number }) {
  const tile = { width: size, height: size, borderRadius: Math.round(size * 0.27), borderCurve: "continuous" as const };
  return <View className="items-center justify-center bg-surface-raised" style={tile}>
    <AppIcon name="monitor" size={Math.round(size * 0.5)} tone="secondary" />
    {online ? <View className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-surface bg-success" /> : null}
  </View>;
}
