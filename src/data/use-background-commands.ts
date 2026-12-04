import type { CohubClient, TaskRunRecord } from "@neta-art/cohub";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useScreenQuery } from "./query";
import { backgroundCommandToolCall, isCommandRunning } from "./task-sync";

const SESSION_COMMANDS_LIMIT = 50;
const STOP_RETRY_MS = 15_000;
const EMPTY_RUNS: readonly TaskRunRecord[] = [];

export type BackgroundCommandsState = {
  runningByTurn: ReadonlyMap<string, readonly TaskRunRecord[]>;
  stoppingIds: ReadonlySet<string>;
  stop: (runId: string) => Promise<void>;
};

/**
 * Tracks `run_command` Tasks spawned by background Bash calls in a Chat.
 * Refreshes via Space realtime (`task.created` / `task.updated`) and lets the user stop
 * any running command in the cloud or on a local Runtime without waking the model.
 */
export function useBackgroundCommands(
  client: CohubClient | null,
  spaceId: string,
  sessionId: string,
  enabled = true,
): BackgroundCommandsState {
  const [stoppingIds, setStoppingIds] = useState<ReadonlySet<string>>(() => new Set());
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const query = useScreenQuery({
    queryKey: [`space:${spaceId}:bg-commands:${sessionId}`],
    queryFn: async () => {
      const response = await client!.tasks.list({
        spaceId,
        sessionId,
        taskType: "run_command",
        limit: SESSION_COMMANDS_LIMIT,
      });
      return response.runs;
    },
    enabled: enabled && Boolean(client && spaceId && sessionId),
    staleTime: 15_000,
    retry: 0,
  });

  const runs = query.data ?? EMPTY_RUNS;
  const runningByTurn = useMemo(() => {
    const map = new Map<string, TaskRunRecord[]>();
    for (const run of runs) {
      if (!run.turnId || !isCommandRunning(run)) continue;
      if (!backgroundCommandToolCall(run)) continue;
      const list = map.get(run.turnId);
      if (list) list.push(run);
      else map.set(run.turnId, [run]);
    }
    return map;
  }, [runs]);

  const activeStoppingIds = useMemo(() => {
    if (stoppingIds.size === 0) return stoppingIds;
    const stillRunning = new Set<string>();
    for (const id of stoppingIds) {
      if (runs.some((run) => run.id === id && isCommandRunning(run))) stillRunning.add(id);
    }
    return stillRunning;
  }, [runs, stoppingIds]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const stop = useCallback(async (runId: string) => {
    if (!client) return;
    setStoppingIds((current) => {
      if (current.has(runId)) return current;
      const next = new Set(current);
      next.add(runId);
      return next;
    });
    try {
      await client.tasks.stop(runId);
      const existing = timersRef.current.get(runId);
      if (existing) clearTimeout(existing);
      timersRef.current.set(
        runId,
        setTimeout(() => {
          timersRef.current.delete(runId);
          setStoppingIds((current) => {
            if (!current.has(runId)) return current;
            const next = new Set(current);
            next.delete(runId);
            return next;
          });
        }, STOP_RETRY_MS),
      );
      void query.refetch();
    } catch (error) {
      setStoppingIds((current) => {
        if (!current.has(runId)) return current;
        const next = new Set(current);
        next.delete(runId);
        return next;
      });
      throw error;
    }
  }, [client, query]);

  return { runningByTurn, stoppingIds: activeStoppingIds, stop };
}
