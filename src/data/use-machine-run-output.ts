import { MACHINE_RUN_STATE_HEADER, type CohubClient } from "@neta-art/cohub";
import { fetch as streamingFetch } from "expo/fetch";
import { useCallback, useEffect, useState } from "react";

/** The output kept on screen; the machine keeps all of it. */
const KEPT = 200_000;
const RETRY_MAX_MS = 5_000;

export type MachineOutputError = "offline" | "failed" | "partial" | "forbidden" | null;

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
  });
}

/**
 * Follows a machine run's output from the machine through the relay. Native fetch has no
 * streaming body; `expo/fetch` does, so quiet publishes still read to where they stopped and
 * ask again from that offset, as the web client does.
 */
export function useMachineRunOutput({ client, taskRunId, enabled = true }: { client: CohubClient | null; taskRunId: string; enabled?: boolean }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<MachineOutputError>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!client || !enabled || !taskRunId) return;
    const controller = new AbortController();
    const decoder = new TextDecoder();
    let offset = 0;
    let failures = 0;
    let offline = false;
    let received = false;

    const keep = (output: string) => {
      if (!output) return;
      received = true;
      setText((current) => (current ? current : output.slice(-KEPT)));
      setLoading(false);
    };

    void (async () => {
      try {
        for (;;) {
          if (controller.signal.aborted) return;
          let link;
          try {
            link = await client.machines.output(taskRunId);
          } catch {
            if (controller.signal.aborted) return;
            setError("failed");
            setLoading(false);
            return;
          }
          const url = `${link.url}${link.url.includes("?") ? "&" : "?"}offset=${offset}`;
          let response: Awaited<ReturnType<typeof streamingFetch>> | null = null;
          try {
            response = await streamingFetch(url, { headers: { authorization: `Bearer ${link.token}` }, signal: controller.signal });
          } catch {
            response = null;
          }
          if (response?.ok && response.body) {
            offline = false;
            const ended = response.headers.get(MACHINE_RUN_STATE_HEADER) === "ended";
            setLoading(false);
            setError(null);
            const reader = response.body.getReader();
            let complete = true;
            for (;;) {
              let chunk: { done: boolean; value?: Uint8Array };
              try {
                chunk = await reader.read();
              } catch {
                complete = false;
                break;
              }
              if (chunk.done) break;
              if (!chunk.value) continue;
              offset += chunk.value.byteLength;
              failures = 0;
              received = true;
              setText((current) => (current + decoder.decode(chunk.value, { stream: true })).slice(-KEPT));
            }
            if (ended && complete) return;
            continue;
          }
          if (response?.body) await response.body.cancel().catch(() => undefined);
          const reason = response?.headers.get(MACHINE_RUN_STATE_HEADER);
          if (controller.signal.aborted) return;
          if (response?.status === 404 && reason === "lost") {
            keep(link.output);
            if (!received) setError("failed");
            return;
          }
          if (link.state === "ended") {
            keep(link.output);
            if (!received) setError("failed");
            else if (offset > 0) setError("partial");
            setLoading(false);
            return;
          }
          if (response?.status === 503 || response?.status === 404) {
            if (response?.status === 503 && !offline) {
              offline = true;
              setError("offline");
            }
            if (controller.signal.aborted) return;
            failures += 1;
            await wait(Math.min(RETRY_MAX_MS, 500 * 2 ** Math.min(failures, 4)), controller.signal);
            continue;
          }
          setError(response?.status === 403 || response?.status === 401 ? "forbidden" : "failed");
          setLoading(false);
          return;
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [attempt, client, enabled, taskRunId]);

  const retry = useCallback(() => {
    setText("");
    setError(null);
    setLoading(true);
    setAttempt((value) => value + 1);
  }, []);
  return { text, loading, error, retry };
}
