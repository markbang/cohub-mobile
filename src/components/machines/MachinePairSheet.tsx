import type { MachinePairing } from "@neta-art/cohub";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { AdaptiveSheet } from "@/src/components/AdaptiveSheet";
import { CopyCommandBlock } from "@/src/components/CopyCommandBlock";
import { useToast } from "@/src/components/Toast";
import { useAppActions } from "@/src/data/context";
import type { AnyMachine } from "@/src/data/machines";
import { useMachines } from "@/src/data/use-machines";
import { useTranslation } from "@/src/i18n";
import { Loader, PrimaryButton } from "@/src/ui";

const INSTALL_COMMAND = "npm install -g @neta-art/cohub-cli";

function clock(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

/** A one-time code and the two commands that pair a computer with the signed-in account. */
export function MachinePairSheet({ onClose, onPaired }: { onClose: () => void; onPaired?: (machine: AnyMachine) => void }) {
  const { client } = useAppActions();
  const { t } = useTranslation();
  const toast = useToast();
  const { data } = useMachines(1_500);
  const [pairing, setPairing] = useState<MachinePairing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const known = useRef<Set<string>>(new Set());
  const request = useRef(0);
  const dataRef = useRef(data);
  useLayoutEffect(() => { dataRef.current = data; });

  const requestPairing = useCallback(async (id: number) => {
    if (!client) return;
    try {
      const next = await client.machines.createPairing();
      if (id !== request.current) return;
      setPairing(next);
      setNow(Date.now());
      setError(null);
    } catch (caught) {
      if (id !== request.current) return;
      setError(caught instanceof Error && caught.message ? caught.message : "");
    }
  }, [client]);

  // The sheet is mounted for one pairing attempt; closing unmounts it and drops the code.
  useEffect(() => {
    const id = ++request.current;
    known.current = new Set([...(dataRef.current?.machines ?? []), ...(dataRef.current?.shared ?? [])].map((machine) => machine.id));
    void requestPairing(id);
    return () => { request.current += 1; };
  }, [requestPairing]);

  const restart = () => {
    const id = ++request.current;
    known.current = new Set([...(dataRef.current?.machines ?? []), ...(dataRef.current?.shared ?? [])].map((machine) => machine.id));
    setPairing(null);
    setError(null);
    setNow(Date.now());
    void requestPairing(id);
  };

  useEffect(() => {
    if (!pairing) return;
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [pairing]);

  useEffect(() => {
    if (!pairing || !data) return;
    const arrived = [...data.machines, ...data.shared].find((machine) => !known.current.has(machine.id));
    if (!arrived) return;
    request.current += 1;
    toast({ title: t("machines.pair.paired"), tone: "success" });
    onPaired?.(arrived);
    onClose();
  }, [data, onClose, onPaired, pairing, t, toast]);

  const remaining = pairing ? Math.max(0, Math.floor((Date.parse(pairing.expiresAt) - now) / 1000)) : 0;
  const expired = Boolean(pairing) && remaining <= 0;

  return <AdaptiveSheet
    visible
    detent="fit"
    title={t("machines.pair.title")}
    onClose={onClose}
    testID="machine-pair-sheet"
  >
    <View className="gap-4">
      <Text className="text-subhead text-fg-muted">{t("machines.pair.intro")}</Text>
      {error !== null ? <View className="gap-3">
        <Text accessibilityRole="alert" className="text-subhead text-danger">{error || t("machines.pair.failed")}</Text>
        <PrimaryButton label={t("common.retry")} icon="refresh" onPress={restart} />
      </View> : !pairing ? <View className="flex-row items-center justify-center gap-2 py-4">
        <Loader accessibilityLabel={t("machines.pair.creating")} />
        <Text className="text-subhead text-fg-muted">{t("machines.pair.creating")}</Text>
      </View> : expired ? <View className="gap-3 rounded-md bg-surface-raised p-3">
        <Text accessibilityRole="alert" className="text-subhead text-fg-muted">{t("machines.pair.expired")}</Text>
        <PrimaryButton label={t("machines.pair.newCode")} icon="refresh" onPress={restart} />
      </View> : <>
        <View className="items-center gap-1 rounded-md bg-surface-raised py-4">
          <Text className="text-caption text-fg-muted">{t("machines.pair.code")}</Text>
          <Text selectable className="text-title font-semibold text-fg" style={{ fontFamily: "SpaceMono" }}>{pairing.code}</Text>
          <Text className="text-caption tabular-nums text-fg-muted">{t("machines.pair.expires", { time: clock(remaining) })}</Text>
        </View>
        <View className="gap-1.5">
          <Text className="text-caption font-semibold text-fg-muted">{t("machines.pair.install")}</Text>
          <CopyCommandBlock command={INSTALL_COMMAND} testID="machine-pair-install-copy" />
        </View>
        <View className="gap-1.5">
          <Text className="text-caption font-semibold text-fg-muted">{t("machines.pair.command")}</Text>
          <CopyCommandBlock command={`cohub machine up --pair ${pairing.code}`} testID="machine-pair-command-copy" />
        </View>
        <View className="flex-row items-center gap-2">
          <Loader accessibilityLabel={t("machines.pair.waiting")} />
          <Text className="min-w-0 flex-1 text-subhead text-fg-muted">{t("machines.pair.waiting")}</Text>
        </View>
      </>}
    </View>
  </AdaptiveSheet>;
}
