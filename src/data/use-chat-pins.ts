import type { CohubClient, UserSessionListItem } from "@neta-art/cohub";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScreenQuery } from "./query";

const key = ["chat-pins"] as const;
const empty: UserSessionListItem[] = [];

export function useChatPins(client: CohubClient | null, enabled: boolean) {
  const cache = useQueryClient();
  const query = useScreenQuery({
    queryKey: key,
    enabled: Boolean(client && enabled),
    queryFn: async () => (await client!.user.pins.listSessions()).sessions,
    intervalMs: 30_000,
  });
  const mutation = useMutation({
    scope: { id: "chat-pins" },
    mutationFn: async ({ id, first }: { id: string; first: boolean }) => {
      const pins = cache.getQueryData<UserSessionListItem[]>(key);
      if (!client || !pins) return;
      if (first) await client.user.pins.reorderSessions([id, ...pins.map((s) => s.id).filter((other) => other !== id)]);
      else await client.user.pins.setSession(id, !pins.some((s) => s.id === id));
    },
    onSettled: () => cache.invalidateQueries({ queryKey: key }),
  });
  return { sessions: query.data ?? empty, ready: Boolean(client && query.data), busy: mutation.isPending, error: query.error, change: mutation.mutateAsync, refresh: query.refetch };
}
