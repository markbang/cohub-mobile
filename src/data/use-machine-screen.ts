import { HttpError, type CohubClient, type DisplayInputEvent } from "@neta-art/cohub";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Image } from "react-native";
import { isAppActive, subscribeAppActive } from "@/src/platform/app-lifecycle";
import { useScreenVisible } from "@/src/ui/pane";
import { createInputQueue, type InputQueue } from "@/src/data/display-control";
import { machineInputsFromEvents } from "@/src/data/machines";

export type MachineScreenFrame = { uri: string; width: number; height: number; seq: number; machineId: string };
export type MachineScreenError = { code: string | null; message: string; fatal: boolean };

/** A paired machine's primary screen, polled as JPEG snapshots through the relay. */
const IDLE_INTERVAL_MS = 1_200;
const ACTIVE_INTERVAL_MS = 300;
const ACTIVE_AFTER_INPUT_MS = 4_000;
const MAX_BACKOFF_MS = 8_000;
// Another client is steering the machine's screen; a snapshot after a short wait can land.
const BUSY_RETRY_MS = 1_000;

/** The machine snapshot arrives as a JPEG Blob; React Native draws it from a data URL. */
function blobDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read the screen image."));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the screen image."));
    reader.readAsDataURL(blob);
  });
}

function imageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (width, height) => resolve({ width, height }), (error) => reject(error));
  });
}

export function machineScreenError(cause: unknown): MachineScreenError {
  if (cause instanceof HttpError) {
    if (cause.status === 403) return { code: "display_off", message: cause.message, fatal: true };
    if (cause.status === 409) return { code: "busy", message: cause.message, fatal: false };
    if (cause.status === 404) return { code: "display_not_found", message: cause.message, fatal: true };
    if (cause.status === 503) return { code: "offline", message: cause.message, fatal: false };
    if (cause.status === 400) return { code: "invalid_input", message: cause.message, fatal: false };
    return { code: cause.code ?? null, message: cause.message, fatal: cause.status === 401 };
  }
  return { code: null, message: cause instanceof Error ? cause.message : String(cause), fatal: false };
}

/**
 * Polls snapshots of a machine's primary screen while it is on view and the app is in front.
 * Live video and relayed stills need WebRTC/ImageBitmap, which React Native does not provide;
 * snapshots use the same relay and local permission as the web screen.
 */
export function useMachineScreen({ client, machine, enabled = true, idleIntervalMs = IDLE_INTERVAL_MS }: { client: CohubClient | null; machine: { id: string; name: string; online: boolean } | null; enabled?: boolean; idleIntervalMs?: number }) {
  const visible = useScreenVisible();
  const active = useAppActive();
  const [frame, setFrame] = useState<MachineScreenFrame | null>(null);
  const [failure, setFailure] = useState<{ machineId: string; error: MachineScreenError } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const lastInputAt = useRef(0);
  const wake = useRef<(() => void) | null>(null);
  const size = useRef<{ width: number; height: number } | null>(null);
  const measuredFor = useRef<string | null>(null);
  const seq = useRef(0);
  const target = useRef(machine);
  useLayoutEffect(() => { target.current = machine; });

  const machineId = machine?.id;
  const machineName = machine?.name;
  const machineOnline = machine?.online === true;
  const polling = Boolean(client && machineId && machineName && machineOnline && enabled && visible && active);

  useEffect(() => {
    if (!polling || !client || !machineId || !machineName) return;
    let alive = true;
    let failures = 0;
    const controller = new AbortController();
    const sleep = (ms: number) => new Promise<void>((resolve) => {
      const timer = setTimeout(done, ms);
      function done() {
        clearTimeout(timer);
        if (wake.current === done) wake.current = null;
        resolve();
      }
      wake.current = done;
    });
    void (async () => {
      while (alive) {
        const started = Date.now();
        let wait = idleIntervalMs;
        try {
          const blob = await client.machines.displaySnapshot(target.current!, controller.signal);
          if (!alive) return;
          const uri = await blobDataUrl(blob);
          if (!alive) return;
          // The screen holds its size between rotations; re-measure periodically in case it changed.
          const dimensions = size.current && measuredFor.current === machineId && seq.current % 10 !== 0 ? size.current : await imageSize(uri);
          size.current = dimensions;
          measuredFor.current = machineId;
          seq.current += 1;
          failures = 0;
          setFrame({ uri, ...dimensions, seq: seq.current, machineId });
          setFailure(null);
          const recent = Date.now() - lastInputAt.current < ACTIVE_AFTER_INPUT_MS;
          wait = Math.max(0, (recent ? ACTIVE_INTERVAL_MS : idleIntervalMs) - (Date.now() - started));
        } catch (cause) {
          if (!alive) return;
          failures += 1;
          const next = machineScreenError(cause);
          setFailure({ machineId, error: next });
          if (next.fatal) return;
          wait = next.code === "busy"
            ? BUSY_RETRY_MS
            : Math.min(MAX_BACKOFF_MS, 600 * 2 ** Math.min(failures - 1, 4));
        }
        await sleep(wait);
      }
    })();
    return () => {
      alive = false;
      controller.abort();
      wake.current?.();
    };
  }, [attempt, client, idleIntervalMs, machineId, machineName, polling]);

  /** Input just landed: take a fresh snapshot shortly after the computer applies it. */
  const kick = useCallback(() => {
    lastInputAt.current = Date.now();
    wake.current?.();
  }, []);
  const noteInput = useCallback(() => { lastInputAt.current = Date.now(); }, []);
  const retry = useCallback(() => {
    size.current = null;
    setFailure(null);
    setAttempt((value) => value + 1);
  }, []);

  const currentFrame = frame && frame.machineId === machineId ? frame : null;
  const error = failure && failure.machineId === machineId ? failure.error : null;
  return {
    frame: currentFrame,
    error,
    loading: polling && !currentFrame && !error,
    online: machineOnline,
    kick,
    noteInput,
    retry,
  };
}

/**
 * Sequences click and text inputs for a machine screen. Pointer moves and keys the machine API
 * cannot carry are dropped; a click's down event is the one that lands, so a tap clicks once.
 */
export function useMachineInput({ client, machine, onSent, onError }: {
  client: CohubClient | null;
  machine: { id: string; name: string } | null;
  onSent?: () => void;
  onError: (error: unknown) => void;
}) {
  const queue = useRef<InputQueue | null>(null);
  const target = useRef(machine);
  useLayoutEffect(() => { target.current = machine; });
  const machineId = machine?.id;
  const machineName = machine?.name;
  const sent = useRef(onSent);
  const failed = useRef(onError);
  useLayoutEffect(() => { sent.current = onSent; failed.current = onError; });

  useEffect(() => {
    if (!client || !machineId || !machineName) return;
    const created = createInputQueue(
      async (events) => {
        for (const input of machineInputsFromEvents(events)) {
          await client.machines.displayInput(target.current!, input);
        }
      },
      (error) => failed.current(error),
      () => sent.current?.(),
    );
    queue.current = created;
    return () => {
      created.close();
      if (queue.current === created) queue.current = null;
    };
  }, [client, machineId, machineName]);

  return useCallback((events: DisplayInputEvent[]) => { queue.current?.push(events); }, []);
}

function useAppActive() {
  const [active, setActive] = useState(isAppActive);
  useEffect(() => subscribeAppActive(setActive), []);
  return active;
}
