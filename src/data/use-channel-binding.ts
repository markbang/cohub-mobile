import type { Connection, CohubClient, SpaceRecord } from "@neta-art/cohub";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "@/src/i18n";
import { useScreenQuery } from "./query";
import { listAllSpaces } from "./space-list";

export function useChannelBinding(client: CohubClient | null, channel: Connection, onChanged: () => void) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const spacesQuery = useScreenQuery({
    queryKey: ["space-list", "all"],
    queryFn: (): Promise<SpaceRecord[]> => listAllSpaces(client!),
    enabled: Boolean(client) && !channel.channels.length,
  });
  const [saveState, setSaveState] = useState<{ status: "idle" | "saving" } | { status: "failed"; message: string }>({ status: "idle" });
  const saving = saveState.status === "saving";
  const saveError = saveState.status === "failed" ? saveState.message : null;
  const loadError = !client ? t("settings.channels.connect") : spacesQuery.error ? spacesQuery.error.message || t("settings.channels.bindingError") : null;

  const save = async (spaceId: string, repository?: string): Promise<void> => {
    if (!client || saving) return;
    setSaveState({ status: "saving" });
    try {
      if (channel.channels.length) await client.connections.removeChannel(channel.id, spaceId);
      else await client.space(spaceId).channels.bind(channel.id, repository ? { scope: [repository] } : undefined);
      void queryClient.invalidateQueries({ queryKey: ["channels"] });
      setSaveState({ status: "idle" });
      onChanged();
    } catch (caught) {
      setSaveState({ status: "failed", message: caught instanceof Error ? caught.message : t("settings.channels.bindingError") });
    }
  };
  return {
    spaces: spacesQuery.data ?? [],
    loading: Boolean(client) && !channel.channels.length && spacesQuery.isPending,
    saving,
    error: saveError ?? loadError,
    load: async () => {
      setSaveState((current) => (current.status === "failed" ? { status: "idle" } : current));
      await spacesQuery.refetch();
    },
    save,
  };
}
