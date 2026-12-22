import type { CohubClient, SessionTurnRecord } from "@neta-art/cohub";
import { generationOutputSource, isActiveGenerationTask, toGenerationTaskView } from "@neta-art/cohub/generation-task";
import { useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { useRouter } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { FlatList, Image, Pressable, Text, TextInput, View } from "react-native";
import { AdaptiveSheet } from "@/src/components/AdaptiveSheet";
import { estimateGeneration, generate, generationTaskIds, textGenerationModels } from "@/src/data/chat-generation";
import { rememberAsk } from "@/src/data/session-asks";
import { formatUsd } from "@/src/data/space-wallet";
import { setImageViewerPayload } from "@/src/data/image-viewer";
import { useScreenQuery } from "@/src/data/query";
import { useTranslation } from "@/src/i18n";
import { AppIcon, FIELD_INPUT_CLASS, IconButton, Loader, PrimaryButton, StatusPill } from "@/src/ui";

function GenerationTile({ client, id, close }: { client: CohubClient; id: string; close: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const query = useScreenQuery({ queryKey: [`task:${id}`], queryFn: () => client.tasks.get(id),
    refetchInterval: ({ state }) => state.data && isActiveGenerationTask(state.data.run) ? 5_000 : false,
  });
  const run = query.data?.run;
  const task = run && toGenerationTaskView(run);
  if (!run || !task) return <View className="size-36 items-center justify-center">{query.error ? <IconButton name="refresh" label={t("common.retry")} onPress={() => void query.refetch()} /> : <Loader />}</View>;
  const images = task.outputs.flatMap((item) => item.type === "image" ? generationOutputSource(run.result, item.index) ?? [] : []);
  const preview = task.outputs[0]?.previewUrl || images[0];
  const detail = () => { close(); router.push({ pathname: "/task/[taskId]", params: { taskId: id } }); };
  return <View className="w-36">
    <Pressable accessibilityRole="button" accessibilityLabel={t(images.length ? "media.openImage" : "task.title")} onPress={() => {
      if (!images.length) return detail();
      setImageViewerPayload({ uris: images, index: 0 });
      close();
      router.push("/image-viewer");
    }} className="size-36 rounded-md bg-surface-raised items-center justify-center overflow-hidden">
      {preview ? <Image source={{ uri: preview }} className="size-36" /> : isActiveGenerationTask(task) ? <Loader /> : <StatusPill label={t(task.status === "failed" ? "ui.status.failed" : "activity.filter.completed")} tone={task.status === "failed" ? "danger" : "success"} />}
    </Pressable>
    <Pressable accessibilityRole="button" onPress={detail} className="min-h-11 flex-row items-center gap-1"><Text numberOfLines={1} className="flex-1 text-caption text-fg">{task.model || t("task.title")}</Text><AppIcon name="chevron-right" tone="muted" size={14} /></Pressable>
  </View>;
}

export function GenerationSheet({ client, spaceId, sessionId, turns, onClose, onCreated }: {
  client: CohubClient; spaceId: string; sessionId: string; turns: readonly SessionTurnRecord[]; onClose: () => void; onCreated: (id: string) => void;
}) {
  const { t } = useTranslation();
  const catalog = useScreenQuery({ queryKey: ["generation-models"], queryFn: async () => textGenerationModels((await client.models.listMultimodal()).models) });
  const cache = useQueryClient();
  const [text, setText] = useState("");
  const [count, setCount] = useState(1);
  const [model, setModel] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string[]>([]);
  const ids = useMemo(() => [...new Set([...created, ...generationTaskIds(turns)])], [created, turns]);
  const request = useRef<{ key: string; id: string } | null>(null);
  const sending = useRef(false);
  const selected = catalog.data?.find((item) => item.model === model);
  const visible = catalog.data?.filter((item) => `${item.title} ${item.model}`.toLowerCase().includes(search.trim().toLowerCase()));
  const estimate = useScreenQuery({
    queryKey: ["generation-estimate", spaceId, model, count, text.trim()],
    enabled: false, gcTime: 0, retry: false,
    queryFn: ({ signal }) => estimateGeneration(client, { spaceId, model, count, text }, signal),
  });
  const amount = estimate.data?.amountUsd;
  const submit = async () => {
    if (sending.current || !selected || !text.trim()) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      const key = JSON.stringify([sessionId, spaceId, model, text, count]);
      if (request.current?.key !== key) request.current = { key, id: randomUUID() };
      const result = await generate(client, { spaceId, sessionId, model, text, count, clientMessageId: request.current.id });
      request.current = null;
      setCreated((current) => [...result.ids, ...current]);
      setText("");
      if (result.ask) {
        rememberAsk(cache, result.ask);
        onClose();
      }
      onCreated(result.sessionId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("generation.failed"));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };
  return <AdaptiveSheet visible title={t("generation.title")} dismissible={!busy} onClose={onClose} footer={<PrimaryButton label={t("generation.submit", { count })} disabled={!selected || !text.trim()} loading={busy} onPress={() => void submit()} />}>
    <View className="gap-3 px-4">
      {ids.length ? <FlatList horizontal data={ids} keyExtractor={(id) => id} extraData={client} contentContainerClassName="gap-2" renderItem={({ item }) => <GenerationTile client={client} id={item} close={onClose} />} /> : null}
      <TextInput multiline editable={!busy} className={`${FIELD_INPUT_CLASS} min-h-22`} placeholder={t("generation.prompt")} accessibilityLabel={t("generation.prompt")} value={text} onChangeText={setText} />
      <View className="flex-row items-center gap-2">
        {selected && text.trim() ? <Pressable accessibilityRole="button" disabled={busy || estimate.isFetching} onPress={() => void estimate.refetch()} className="min-h-11 flex-1 justify-center active:opacity-70">
          <Text className="text-subhead text-accent">{estimate.isFetching ? t("generation.estimating") : estimate.isError || (estimate.isSuccess && amount == null) ? t("generation.unavailable") : amount != null ? t("generation.estimate", { amount: formatUsd(amount, 8) }) : t("generation.check")}</Text>
        </Pressable> : <Text className="flex-1 text-caption text-fg-muted">{t("generation.billing")}</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel={t("generation.less")} disabled={busy || count === 1} onPress={() => setCount(count - 1)} className="size-11 items-center justify-center"><Text className={`text-title ${count === 1 ? "text-fg-faint" : "text-accent"}`}>−</Text></Pressable>
        <Text className="text-body tabular-nums text-fg">{count}</Text>
        <IconButton name="plus" label={t("generation.more")} disabled={busy || count === 16} onPress={() => setCount(count + 1)} />
      </View>
      {error ? <Text accessibilityRole="alert" className="text-body text-danger">{error}</Text> : null}
      {selected ? <Pressable disabled={busy} onPress={() => setModel("")} className="min-h-11 flex-row items-center gap-2"><AppIcon name="check" tone="accent" size={18} /><Text className="flex-1 text-body text-accent">{selected.title || model}</Text><AppIcon name="chevron-down" tone="muted" size={16} /></Pressable> : <>
        <TextInput className={FIELD_INPUT_CLASS} value={search} onChangeText={setSearch} placeholder={t("model.search")} accessibilityLabel={t("model.search")} />
        {catalog.isPending ? <Loader /> : catalog.error ? <PrimaryButton label={t("common.retry")} onPress={() => void catalog.refetch()} /> : !visible?.length ? <Text className="text-body text-fg-muted">{t("model.noMatch")}</Text> : visible.map((item) => <Pressable key={item.model} onPress={() => setModel(item.model)} className="min-h-11 justify-center active:opacity-70"><Text className="text-body text-fg">{item.title || item.model}</Text>{item.title ? <Text className="text-caption text-fg-muted">{item.model}</Text> : null}</Pressable>)}
      </>}
    </View>
  </AdaptiveSheet>;
}
