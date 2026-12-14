import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ChatModelSelection } from "./types";

export function modelPinId(model: ChatModelSelection): string {
  return JSON.stringify([model.provider, model.id, model.thinkingLevel ?? null]);
}

export function useModelPins(userKey: string, harness: string) {
  const cache = useQueryClient();
  const key = ["model-pins", userKey, harness];
  const storageKey = JSON.stringify(key);
  const query = useQuery({
    queryKey: key, enabled: Boolean(userKey), staleTime: "static",
    queryFn: async (): Promise<string[]> => {
      const value: unknown = JSON.parse(await AsyncStorage.getItem(storageKey) ?? "[]");
      if (!Array.isArray(value) || !value.every((id) => typeof id === "string")) throw new Error("Invalid model pins");
      return value;
    },
  });
  const save = useMutation({
    scope: { id: storageKey },
    mutationFn: async (id: string) => {
      const current = cache.getQueryData<string[]>(key);
      if (!current) return;
      const next = current.includes(id) ? current.filter((item) => item !== id) : [id, ...current];
      await AsyncStorage.setItem(storageKey, JSON.stringify(next));
      cache.setQueryData(key, next);
    },
  });
  return { ids: query.data, toggle: save.mutate, busy: save.isPending, failed: query.isError || save.isError };
}
