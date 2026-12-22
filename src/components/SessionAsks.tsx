import { isAskStalled, type Ask, type AskQuestion, type CohubClient } from "@neta-art/cohub";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Image, Pressable, Text, TextInput, View } from "react-native";
import { AdaptiveSheet } from "@/src/components/AdaptiveSheet";
import { useScreenQuery } from "@/src/data/query";
import { askAnswers, asksKey, rememberAsk, resolveAsk, togglePick, type AnswerDraft, type PickValue } from "@/src/data/session-asks";
import { useTranslation } from "@/src/i18n";
import { AppIcon, FIELD_INPUT_CLASS, PrimaryButton } from "@/src/ui";

function Question({ question, draft, disabled, onChange }: { question: AskQuestion; draft: AnswerDraft; disabled: boolean; onChange: (draft: AnswerDraft) => void }) {
  const { t } = useTranslation();
  const multiple = question.type === "choice" && question.multiple;
  const options: { value: PickValue; label: string; detail?: string }[] = question.type === "noul"
    ? [{ value: true, label: t("ask.yes") }, { value: false, label: t("ask.no") }]
    : question.type === "score" ? question.criteria.map((label, value) => ({ value, label }))
      : Object.entries(question.criteria).map(([value, label]) => ({ value, label, detail: question.details?.[value] }));
  const picks = draft.picks ?? [];
  return <View className="gap-1">
    <Text selectable className="text-body font-semibold text-fg">{question.instructions}</Text>
    {multiple ? <Text className="text-caption text-fg-muted">{t("ask.multiple")}</Text> : null}
    {options.map(({ value, label, detail }) => {
      const checked = picks.includes(value);
      return <Pressable key={String(value)} accessibilityRole={multiple ? "checkbox" : "radio"} accessibilityState={{ checked, disabled }} disabled={disabled}
        onPress={() => onChange({ ...draft, picks: togglePick(question, picks, value) })}
        className={`min-h-11 flex-row items-center gap-2 rounded-sm px-3 py-2 ${checked ? "bg-surface-raised" : "active:bg-surface-pressed"}`}>
        <View className="min-w-0 flex-1">
          <Text className={checked ? "text-body text-accent" : "text-body text-fg"}>{label}</Text>
          {detail ? <Text className="text-caption text-fg-muted">{detail}</Text> : null}
        </View>
        {checked ? <AppIcon name="check" tone="accent" size={18} /> : null}
      </Pressable>;
    })}
    <TextInput multiline editable={!disabled} maxLength={4000} accessibilityLabel={question.instructions} placeholder={t(picks.length ? "ask.note" : "ask.write")} value={draft.text ?? ""} onChangeText={(text) => onChange({ ...draft, text })} className={FIELD_INPUT_CLASS} />
  </View>;
}

function AskContext({ state }: { state: Ask["state"] }) {
  if (!state) return null;
  const items = Array.isArray(state) ? state : [state];
  return items.map((item, index) => {
    const source = typeof item === "object" && item.image_url;
    const uri = typeof source === "string" ? source : source && typeof source === "object" && "url" in source ? source.url : null;
    if (typeof uri === "string" && /^(https?:\/\/|data:image\/)/i.test(uri)) return <Image key={index} source={{ uri }} resizeMode="contain" className="h-44 w-full" />;
    return <Text key={index} selectable className="text-subhead text-fg-secondary">{typeof item === "string" ? item : JSON.stringify(item, null, 2)}</Text>;
  });
}

export function SessionAsks({ client, spaceId, sessionId, running, onRestore, onSettled }: {
  client: CohubClient; spaceId: string; sessionId: string; running: boolean; onRestore: (text: string) => void; onSettled: () => void;
}) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  const query = useScreenQuery({
    queryKey: asksKey(sessionId),
    queryFn: ({ signal }) => client.space(spaceId).session(sessionId).asks({ status: "pending", signal }),
    refetchInterval: ({ state }) => running || state.data?.length ? 10_000 : false,
  });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [drafts, setDrafts] = useState(new Map<string, Map<string, AnswerDraft>>());
  const asks = query.data ?? [];
  const first = asks[0];
  if (!first) return query.isError ? <PrimaryButton variant="secondary" label={t("ask.reload")} loading={query.isFetching} onPress={() => void query.refetch()} /> : null;
  const title = first.title || Object.values(first.questions)[0]?.instructions || t("ask.title");
  const submit = async (ask: Ask, action: "answer" | "retry" | "cancel", held: string) => {
    if (busy) return;
    setBusy(ask.id);
    setError(null);
    try {
      const result = await resolveAsk(client, ask, action, drafts.get(ask.id) ?? new Map());
      rememberAsk(cache, result);
      setDrafts((current) => { const next = new Map(current); next.delete(ask.id); return next; });
      if (action === "cancel" && held) onRestore(held);
      if (!isAskStalled(result) && asks.length === 1) setOpen(false);
      onSettled();
    } catch (cause) {
      setError({ id: ask.id, message: cause instanceof Error ? cause.message : t("ask.failed") });
    } finally {
      setBusy(null);
      void query.refetch();
    }
  };
  return <>
    <Pressable accessibilityRole="button" onPress={() => setOpen(true)} className="mx-3 mt-2 min-h-11 flex-row items-center gap-2 rounded-md bg-surface-raised px-3 py-2 active:opacity-70">
      <Text className="text-subhead font-semibold text-accent">{t(first.held ? "ask.held" : "ask.waiting")}</Text>
      <Text numberOfLines={1} className="min-w-0 flex-1 text-subhead text-fg">{title}</Text>
      {asks.length > 1 ? <Text className="text-caption text-fg-muted">{asks.length}</Text> : null}
      <AppIcon name="chevron-right" size={16} tone="muted" />
    </Pressable>
    {open ? <AdaptiveSheet visible title={t("ask.title")} dismissible={!busy} onClose={() => setOpen(false)}>
      <View className="gap-6 px-4">
        {asks.map((ask) => {
          const held = (ask.held?.content ?? []).flatMap((block) => block.type === "text" ? [block.text] : []).join("\n\n");
          const stalled = isAskStalled(ask);
          const editable = !stalled && ask.canAnswer;
          const draft = drafts.get(ask.id) ?? new Map<string, AnswerDraft>();
          return <View key={ask.id} className="gap-3">
            {ask.title ? <Text selectable className="text-body font-semibold text-fg">{ask.title}</Text> : null}
            {held ? <Text selectable className="text-subhead text-fg-secondary">{held}</Text> : null}
            <AskContext state={ask.state} />
            {stalled ? <Text accessibilityRole="alert" className="text-subhead text-danger">{ask.continuation.error || t("ask.failed")}</Text> : null}
            {Object.entries(ask.questions).map(([id, question]) => editable
              ? <Question key={id} question={question} draft={draft.get(id) ?? {}} disabled={Boolean(busy)} onChange={(value) => setDrafts((current) => new Map(current).set(ask.id, new Map(current.get(ask.id)).set(id, value)))} />
              : <Text key={id} selectable className="text-body text-fg">{question.instructions}</Text>)}
            {error?.id === ask.id ? <Text accessibilityRole="alert" selectable className="text-subhead text-danger">{error.message}</Text> : null}
            {editable || (stalled && ask.canRetry) ? <View className="gap-2">
              {editable || ask.continuation.status === "failed" ? <PrimaryButton label={t(stalled ? "common.retry" : "ask.submit")} loading={busy === ask.id} disabled={Boolean(busy) || (editable && !askAnswers(ask.questions, draft))} onPress={() => void submit(ask, stalled ? "retry" : "answer", held)} /> : null}
              <PrimaryButton variant="secondary" disabled={Boolean(busy)} label={t(held ? "ask.restore" : "common.dismiss")} onPress={() => void submit(ask, "cancel", held)} />
            </View> : <Text className="text-caption text-fg-muted">{t("ask.other")}</Text>}
          </View>;
        })}
      </View>
    </AdaptiveSheet> : null}
  </>;
}
