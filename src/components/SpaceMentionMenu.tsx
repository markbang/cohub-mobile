import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from "react-native";
import type { SpaceMentionMenuState } from "@/src/data/use-composer-mentions";
import type { ComposerSuggestion } from "@/src/data/space-mentions";
import { useTranslation } from "@/src/i18n";
import { Avatar, IconButton, Loader } from "@/src/ui";
import { PopoverSurface } from "@/src/ui/PopoverSurface";
import { displaySpaceName } from "@/src/utils";
import { popover } from "@/src/motion";

/** Non-modal so the composer keeps focus and the keyboard while the query is typed. */
export function SpaceMentionMenu({ menu, onSelect, onDismiss, style }: { menu: SpaceMentionMenuState; onSelect: (item: ComposerSuggestion) => void; onDismiss: () => void; style?: ViewStyle }) {
  const { t } = useTranslation();
  const tabs = ["spaces", "connections", ...(menu.hasSpace ? ["users" as const] : []), "machines"] as const;
  // Grows up out of the composer it sits on.
  return <PopoverSurface origin={["50%", "100%", 0]} fromScale={popover.typingFromScale} testID="space-mention-menu" accessibilityLabel={t("mentions.title")} panel style={style}>
    <View className="flex-row items-center gap-2 pl-4 pr-1 py-1">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always">
        {tabs.map((tab) => <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: tab === menu.tab }} onPress={() => menu.setTab(tab)} className="min-h-11 justify-center pr-4 active:opacity-70">
          <Text className={`text-subhead font-semibold ${tab === menu.tab ? "text-accent" : "text-fg-muted"}`}>{t(`mentions.${tab}`)}</Text>
        </Pressable>)}
      </ScrollView>
      <IconButton name="x" label={t("mentions.dismiss")} size={40} onPress={onDismiss} />
    </View>
    {menu.remoteFailed ? <View className="flex-row items-center px-4">
      <Text className="flex-1 text-caption text-danger">{t(menu.tab === "spaces" ? "mentions.localOnly" : "mentions.failed")}</Text>
      {menu.tab !== "spaces" ? <IconButton name="refresh" label={t("common.retry")} onPress={menu.retry} /> : null}
    </View> : null}
    {menu.items.length === 0 ? menu.remoteFailed ? null : <View className="min-h-22 items-center justify-center px-5 pb-3">
      {menu.loading ? <Loader accessibilityLabel={t("mentions.searching")} /> : <>
        <Text className="text-body font-semibold text-fg text-center">{t(menu.tab === "spaces" ? "mentions.empty" : "mentions.noMatch")}</Text>
        {menu.tab === "spaces" ? <Text className="text-caption text-fg-muted mt-1 text-center">{t("mentions.emptyHint")}</Text> : null}
      </>}
    </View> : <ScrollView style={styles.list} keyboardShouldPersistTaps="always" keyboardDismissMode="none">
      {menu.items.map((item) => {
        const name = item.name ?? displaySpaceName(null);
        const description = "kind" in item && item.kind === "machines" ? t(item.online ? "runtime.online" : "runtime.offline") : item.description;
        return <Pressable key={"kind" in item ? item.id : item.spaceId} accessibilityRole="button" accessibilityLabel={t("mentions.select", { name })} onPress={() => onSelect(item)} className="min-h-13 flex-row items-center gap-3 px-3 py-2 active:opacity-70">
          <Avatar name={name} uri={item.avatarUrl} size={36} />
          <View className="flex-1 min-w-0">
            <Text numberOfLines={1} className="text-body font-semibold text-fg">{name}</Text>
            {description ? <Text numberOfLines={1} className="mt-px text-caption text-fg-muted">{description}</Text> : null}
          </View>
        </Pressable>;
      })}
    </ScrollView>}
  </PopoverSurface>;
}

const styles = StyleSheet.create({
  list: { maxHeight: 232, flexGrow: 0 },
});
