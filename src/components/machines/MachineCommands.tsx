import { HttpError, MACHINE_COMMAND_MAX_LENGTH, type MachineRun } from "@neta-art/cohub";
import * as Clipboard from "expo-clipboard";
import { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { ConfirmSheet } from "@/src/components/SystemDialogs";
import { useToast } from "@/src/components/Toast";
import { useAppActions } from "@/src/data/context";
import { isActiveMachineRun, machineRunState, machineUserLabel, type AnyMachine, type MachineRunState } from "@/src/data/machines";
import { useMachinesCache } from "@/src/data/use-machines";
import { useRelativeTime } from "@/src/data/use-relative-time";
import { useAppTheme } from "@/src/theme";
import { useTranslation, type Translate } from "@/src/i18n";
import { AppIcon, IconButton, PrimaryButton, StatusPill, type IconName } from "@/src/ui";
import { MachineRunOutput } from "./MachineRunOutput";

const MONO = { fontFamily: "SpaceMono" } as const;

type PendingRun = { id: string; command: string; pending: true };
type RunLike = MachineRun | PendingRun;

function isPendingRun(run: RunLike): run is PendingRun {
  return "pending" in run;
}

function runActive(run: RunLike) {
  return isPendingRun(run) || isActiveMachineRun(run);
}

function runState(run: RunLike): MachineRunState {
  return isPendingRun(run) ? "pending" : machineRunState(run);
}

function runStatusText(run: RunLike, t: Translate) {
  if (isPendingRun(run)) return t("machines.run.pending");
  switch (machineRunState(run)) {
    case "pending": return t("machines.run.pending");
    case "running": return t("machines.run.running");
    case "succeeded": return t("machines.run.succeeded");
    case "failed": return t("machines.run.failed", { code: String(run.exitCode ?? "?") });
    case "stopped": return t("machines.run.stopped");
  }
}

const RUN_TONES: Record<MachineRunState, "neutral" | "success" | "warning" | "danger" | "info"> = {
  pending: "neutral",
  running: "info",
  succeeded: "success",
  failed: "danger",
  stopped: "neutral",
};

function RunBadge({ run }: { run: RunLike }) {
  const { t } = useTranslation();
  const state = runState(run);
  const label = runStatusText(run, t);
  if (state === "succeeded") return <View accessible accessibilityLabel={label}><AppIcon name="check" size={16} tone="success" /></View>;
  return <StatusPill label={label} tone={RUN_TONES[state]} dot={state === "pending" || state === "running"} />;
}

/** Runs shell commands on the machine and follows each run's output. */
export function MachineCommands({ machine }: { machine: AnyMachine }) {
  const { client, userUuid } = useAppActions();
  const { t } = useTranslation();
  const theme = useAppTheme();
  const toast = useToast();
  const cache = useMachinesCache();
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingRun[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [stopping, setStopping] = useState<RunLike | null>(null);
  const [stopBusy, setStopBusy] = useState(false);
  const [stopError, setStopError] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);

  const runs = useMemo<RunLike[]>(() => {
    const known = new Set(machine.runs.map((run) => run.id));
    return [...pending.filter((run) => !known.has(run.id)), ...machine.runs];
  }, [machine.runs, pending]);

  const command = draft.trim();
  const tooLong = command.length > MACHINE_COMMAND_MAX_LENGTH;
  const disabled = !machine.online || submitting || !command || tooLong;

  const copy = useCallback((text: string) => {
    void Clipboard.setStringAsync(text).then(
      () => toast({ title: t("machines.copied"), tone: "success" }),
      () => toast({ title: t("machines.copyFailed"), tone: "danger" }),
    );
  }, [t, toast]);

  const run = async () => {
    if (!client || disabled) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await client.machines.run(machine, command);
      setPending((current) => [
        { id: result.taskRunId, command, pending: true },
        ...current.filter((run) => !machine.runs.some((known) => known.id === run.id)),
      ]);
      setDraft("");
      setExpanded(result.taskRunId);
      void cache.refresh();
    } catch (caught) {
      if (caught instanceof HttpError && [403, 404, 409].includes(caught.status)) {
        setError(t("machines.commands.unavailable"));
        void cache.refresh();
      } else {
        setError(caught instanceof Error && caught.message ? caught.message : t("machines.commands.failed"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const reuse = (next: string) => {
    setDraft(next);
    setError(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const confirmStop = async () => {
    if (!client || !stopping || stopBusy) return;
    setStopBusy(true);
    setStopError(null);
    try {
      await client.tasks.stop(stopping.id);
      setStopping(null);
      void cache.refresh();
    } catch (caught) {
      setStopError(caught instanceof Error && caught.message ? caught.message : t("machines.run.stopFailed"));
    } finally {
      setStopBusy(false);
    }
  };

  return <View className="gap-3">
    <View className="gap-2">
      <View className="flex-row items-center gap-2">
        <View className={`min-h-12 min-w-0 flex-1 flex-row items-center rounded-sm bg-surface-raised pl-3 pr-2 ${machine.online ? "" : "opacity-55"}`}>
          <Text aria-hidden className="pr-1 text-code text-fg-faint" style={MONO}>$</Text>
          <TextInput
            ref={inputRef}
            value={draft}
            onChangeText={(next) => { setDraft(next); setError(null); }}
            editable={machine.online && !submitting}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            returnKeyType="go"
            onSubmitEditing={() => void run()}
            placeholder={t("machines.commands.placeholder", { name: machine.name })}
            placeholderTextColor={theme.colors.textFaint}
            accessibilityLabel={t("machines.commands.placeholder", { name: machine.name })}
            accessibilityState={{ disabled }}
            className="min-h-12 min-w-0 flex-1 py-2 text-code text-fg"
            style={MONO}
          />
        </View>
        <PrimaryButton label={t("machines.commands.run")} icon="play" loading={submitting} disabled={disabled} onPress={() => void run()} />
      </View>
      {!machine.online ? <Text className="text-caption text-fg-muted">{t("machines.commands.offline")}</Text> : null}
      {tooLong ? <Text accessibilityRole="alert" className="text-caption text-danger">{t("machines.commands.tooLong", { limit: String(MACHINE_COMMAND_MAX_LENGTH) })}</Text> : error ? <Text selectable accessibilityRole="alert" className="text-caption text-danger">{error}</Text> : null}
    </View>

    {runs.length === 0 ? <Text className="text-subhead text-fg-muted">{t("machines.commands.empty")}</Text> : <View className="gap-2">
      {runs.map((item) => {
        const open = expanded === item.id;
        const active = runActive(item);
        const pendingRun = isPendingRun(item);
        return <View key={item.id} className="overflow-hidden rounded-md bg-surface">
          <View className="flex-row items-center">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.command}, ${runStatusText(item, t)}`}
              accessibilityState={{ expanded: open }}
              onPress={() => setExpanded((current) => current === item.id ? null : item.id)}
              className="min-h-13 min-w-0 flex-1 flex-row items-center gap-2 py-2 pl-3 pr-2 active:bg-surface-pressed"
            >
              <AppIcon name={open ? "chevron-down" : "chevron-right"} size={14} tone="faint" />
              <View className="min-w-0 flex-1 gap-0.5">
                <Text numberOfLines={1} className="text-code text-fg" style={MONO}>{item.command}</Text>
                {pendingRun ? null : <RunMeta run={item} selfId={userUuid} />}
              </View>
              <RunBadge run={item} />
            </Pressable>
            {active && machine.online ? <IconButton name="stop" label={t("machines.run.stop")} tone="danger" size={36} disabled={Boolean(stopping)} onPress={() => { setStopError(null); setStopping(item); }} /> : null}
          </View>
          {open ? <View className="gap-2 border-t border-border px-3 pb-3 pt-2">
            <MachineRunOutput taskRunId={item.id} />
            <View className="flex-row items-center gap-1">
              <ActionButton icon="copy" label={t("machines.copyCommand")} onPress={() => copy(item.command)} />
              {machine.online && !active ? <ActionButton icon="history" label={t("machines.run.reuse")} onPress={() => reuse(item.command)} /> : null}
            </View>
          </View> : null}
        </View>;
      })}
    </View>}

    <ConfirmSheet
      visible={Boolean(stopping)}
      title={t("machines.run.stopConfirm")}
      message={t("machines.run.stopConfirmBody")}
      confirmLabel={t("machines.run.stop")}
      busy={stopBusy}
      error={stopError}
      onConfirm={() => void confirmStop()}
      onClose={() => { if (!stopBusy) { setStopping(null); setStopError(null); } }}
      testID="machine-run-stop-confirm"
    />
  </View>;
}

function RunMeta({ run, selfId }: { run: MachineRun; selfId: string }) {
  const age = useRelativeTime(run.createdAt);
  const theirs = run.user.id !== selfId;
  const parts = [theirs ? machineUserLabel(run.user) : null, age].filter(Boolean);
  return parts.length > 0 ? <Text numberOfLines={1} className="text-caption text-fg-muted">{parts.join(" · ")}</Text> : null;
}

function ActionButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} className="min-h-11 flex-row items-center gap-1.5 rounded-sm px-2 active:bg-surface-pressed">
    <AppIcon name={icon} size={16} tone="accent" />
    <Text className="text-subhead font-medium text-accent">{label}</Text>
  </Pressable>;
}
