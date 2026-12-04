import type { CohubClient, TaskRunRecord } from "@neta-art/cohub";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function isCommandRunning(run: Pick<TaskRunRecord, "status">): boolean {
  return run.status === "pending" || run.status === "running";
}

export function runCommandTermination(
  run: Pick<TaskRunRecord, "taskType" | "status" | "result">,
): "exited" | "aborted" | "timed_out" | null {
  if (run.taskType !== "run_command" || run.status !== "completed") return null;
  const reason = asRecord(asRecord(run.result)?.termination)?.reason;
  return reason === "aborted" || reason === "timed_out" ? reason : "exited";
}

export function backgroundCommandToolCall(
  run: Pick<TaskRunRecord, "taskType" | "payload">,
): string | null {
  if (run.taskType !== "run_command") return null;
  const origin = asRecord(asRecord(asRecord(run.payload)?.data)?.origin);
  return origin?.kind === "bash_tool_call" && typeof origin.toolCallId === "string"
    ? origin.toolCallId
    : null;
}

export function runCommandText(run: Pick<TaskRunRecord, "payload">): string {
  const command = asRecord(asRecord(run.payload)?.data)?.command;
  return typeof command === "string" ? command.trim() : "";
}

export function mergeTaskRuns(current: TaskRunRecord[], incoming: TaskRunRecord[]): TaskRunRecord[] {
  const byId = new Map(current.map((task) => [task.id, task]));
  for (const task of incoming) {
    const previous = byId.get(task.id);
    if (!previous || Date.parse(task.updatedAt) >= Date.parse(previous.updatedAt)) byId.set(task.id, task);
  }
  return [...byId.values()].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
}

/** Recheck loaded active runs even when new tasks push them out of the first page. */
export async function refreshTaskRuns(client: CohubClient, spaceId: string, current: TaskRunRecord[]): Promise<TaskRunRecord[]> {
  const head = await client.tasks.list({ spaceId, limit: 8 });
  const headIds = new Set(head.runs.map((task) => task.id));
  const activeIds = current.filter((task) => !headIds.has(task.id) && (task.status === "running" || task.status === "pending")).map((task) => task.id);
  const runs = [...head.runs];
  for (let offset = 0; offset < activeIds.length; offset += 100) {
    const response = await client.tasks.getMany(activeIds.slice(offset, offset + 100), { spaceId });
    runs.push(...response.runs);
  }
  return runs;
}
