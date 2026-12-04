import type { InboxItem } from "@neta-art/cohub";
import type { ViewToken } from "@legendapp/list/react-native";
import { AnimatedLegendList } from "@legendapp/list/reanimated";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { View, type ScrollView } from "react-native";
import { useAnimatedRef, useScrollOffset, useSharedValue } from "react-native-reanimated";
import { InboxRow } from "@/src/components/InboxRow";
import { useToast } from "@/src/components/Toast";
import { inboxTarget, type InboxFilter } from "@/src/data/inbox";
import { useInboxList, useInboxSummary, useMarkInboxRead } from "@/src/data/use-inbox";
import { useTranslation } from "@/src/i18n";
import { AppRefreshControl, DataError, EmptyState, IconButton, ListEdgeLoader, LoadingRows, Screen, Segmented, TopBar } from "@/src/ui";
import { useOpenChat } from "@/src/ui/pane";
import { ListContinuityProvider, ListContinuityRow, useListContinuity } from "@/src/ui/list-continuity";

const NO_ITEMS: InboxItem[] = [];
const inboxItemKey = (item: InboxItem) => item.id;

export default function InboxScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const toast = useToast();
  const openChat = useOpenChat();
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [refreshing, setRefreshing] = useState(false);
  const { unread } = useInboxSummary();
  const list = useInboxList(filter);
  const markRead = useMarkInboxRead();
  const items = list.items;
  const error = list.query.error ? list.query.error.message || t("inbox.loadFailed") : null;
  const failedRead = (caught: unknown) => toast({ title: t("chats.markAllRead.failed"), message: caught instanceof Error ? caught.message : undefined, tone: "danger" });
  const read = (item: InboxItem) => { void markRead({ ids: [item.id] }).catch(failedRead); };
  const open = (item: InboxItem) => {
    if (!item.readAt) read(item);
    const target = inboxTarget(item);
    if (target?.kind === "chat") openChat({ sessionId: target.sessionId, spaceId: target.spaceId ?? undefined });
    else if (target?.kind === "space") router.push({ pathname: "/space/[spaceId]", params: { spaceId: target.spaceId } });
    else if (target?.kind === "settings") router.push({ pathname: "/settings/[section]", params: { section: target.section } });
  };
  const loadMore = async () => {
    try {
      await list.loadMore();
    } catch (caught) {
      toast({ title: t("inbox.loadFailed"), message: caught instanceof Error ? caught.message : undefined, tone: "danger" });
    }
  };
  const refresh = () => {
    setRefreshing(true);
    void list.query.refetch().finally(() => setRefreshing(false));
  };
  const scrollRef = useAnimatedRef<ScrollView>();
  const scrollY = useSharedValue(0);
  useScrollOffset(scrollRef, scrollY);
  // Rows change in place while a finger or a fling moves the list.
  const scrollingRef = useRef({ dragging: false, momentum: false });
  const visibleRowsRef = useRef<(keys: readonly string[]) => void>(() => undefined);
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ViewToken<InboxItem>[] }) => {
    visibleRowsRef.current(viewableItems.filter((token) => token.isViewable).map((token) => token.key));
  }, []);
  const rowMotion = useListContinuity({
    items: items ?? NO_ITEMS,
    keyOf: inboxItemKey,
    list: filter,
    query: "",
    quiet: () => scrollingRef.current.dragging || scrollingRef.current.momentum || refreshing,
    scrollY,
    contentInset: 0,
  });
  useEffect(() => { visibleRowsRef.current = rowMotion.setVisibleKeys; });

  return <Screen>
    <TopBar
      title={t("route.inbox")}
      onBack={() => router.back()}
      actions={<>
        <IconButton name="check-check" label={t("chats.action.markAllRead")} disabled={unread === 0} onPress={() => void markRead({ all: true }).catch(failedRead)} />
        <IconButton name="settings" label={t("inbox.settings")} onPress={() => router.push("/settings/notifications")} />
      </>}
    />
    <View className="px-4 pb-2 pt-2">
      <Segmented
        options={[{ value: "all", label: t("inbox.filter.all") }, { value: "unread", label: t("inbox.filter.unread") }]}
        value={filter}
        onChange={setFilter}
      />
    </View>
    {error && !items ? <DataError message={error} onRetry={() => void list.query.refetch()} /> : null}
    {!items ? (error ? null : <LoadingRows count={6} />) : <ListContinuityProvider rows={rowMotion.rows}><AnimatedLegendList
      // The two filters are separate lists; a remount starts the other one at its top.
      key={filter}
      refScrollView={scrollRef}
      onScrollBeginDrag={() => { scrollingRef.current = { dragging: true, momentum: false }; }}
      onScrollEndDrag={() => { scrollingRef.current.dragging = false; }}
      onMomentumScrollBegin={() => { scrollingRef.current.momentum = true; }}
      onMomentumScrollEnd={() => { scrollingRef.current.momentum = false; }}
      scrollEventThrottle={16}
      data={rowMotion.data}
      itemLayoutAnimation={rowMotion.itemLayoutAnimation}
      keyExtractor={inboxItemKey}
      onViewableItemsChanged={onViewableItemsChanged}
      onLayout={rowMotion.onListLayout}
      estimatedItemSize={80}
      contentContainerStyle={{ paddingBottom: 32, flexGrow: items.length ? undefined : 1 }}
      ListHeaderComponent={<View onLayout={rowMotion.onHeaderLayout} />}
      renderItem={({ item }) => <ListContinuityRow rowKey={item.id}><InboxRow item={item} onOpen={open} onMarkRead={read} /></ListContinuityRow>}
      onEndReached={() => void loadMore()}
      onEndReachedThreshold={0.6}
      ListEmptyComponent={<EmptyState icon="bell" title={t("inbox.empty.title")} description={t("inbox.empty.body")} />}
      ListFooterComponent={list.loadingMore ? <ListEdgeLoader /> : null}
      refreshControl={<AppRefreshControl refreshing={refreshing} onRefresh={refresh} />}
    /></ListContinuityProvider>}
  </Screen>;
}
