import { HttpError, type DisplayInfo, type DisplayInputEvent, type DisplayLink } from "@neta-art/cohub";

export type DisplayFailure = { code: string; message?: string };
export type LiveDisplay = {
  stream: DisplayLink["stream"];
  display: DisplayInfo | null;
  focus: DisplayLink["focus"];
  size: { width: number; height: number } | null;
  stats: { fps: number; ms: number } | null;
  error: DisplayFailure | null;
};
export const connecting: LiveDisplay = { stream: null, display: null, focus: null, size: null, stats: null, error: null };

const RETRIES = [1_000, 3_000, 8_000];
const TRANSIENT = new Set(["lost", "failed", "idle", "shutdown", "connect_timeout", "busy", "offline", "sandbox_offline"]);

export function displayFailure(cause: unknown, machine: boolean): DisplayFailure {
  if (!(cause instanceof HttpError)) return { code: "failed" };
  if (cause.status === 403) return { code: machine ? "off" : "forbidden" };
  if (cause.status === 404) return { code: "display_not_found" };
  if (cause.status === 409) return { code: "busy" };
  if (cause.status === 503) return { code: machine ? "offline" : "sandbox_offline" };
  return { code: cause.code ?? "request", message: cause.message };
}

type Options = {
  open: (signal: AbortSignal) => Promise<DisplayLink | null>;
  machine: boolean;
  update: (state: LiveDisplay) => void;
  inputFailed: () => void;
};

/** Relay readiness is only signaling. Wait for the renderer to see video before accepting input. */
export function watchDisplay({ open, machine, update, inputFailed }: Options) {
  let current: DisplayLink | null = null;
  let state = connecting;
  let retries = 0;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  let timeout: ReturnType<typeof setTimeout>;
  let cleanup: () => void;
  const show = (next: LiveDisplay) => { state = next; update(next); };

  function start() {
    const controller = new AbortController();
    const { signal } = controller;
    timeout = setTimeout(() => fail({ code: "connect_timeout" }), 30_000);
    let keyframe: ReturnType<typeof setTimeout> | undefined;
    let stats: ReturnType<typeof setInterval> | undefined;
    show(connecting);
    cleanup = () => {
      controller.abort();
      clearTimeout(timeout);
      clearTimeout(keyframe);
      clearInterval(stats);
      current?.close();
      current = null;
    };
    function fail(error: DisplayFailure) {
      if (signal.aborted) return;
      cleanup();
      show({ ...connecting, error });
      const delay = RETRIES[retries];
      if (delay !== undefined && TRANSIENT.has(error.code)) {
        retries++;
        reconnect = setTimeout(start, delay);
      }
    }
    void open(signal).then((link) => {
      if (!link) return fail({ code: "native_required" });
      if (signal.aborted) return link.close();
      current = link;
      const sync = () => {
        if (signal.aborted) return;
        if (link.state === "closed") return fail({ code: link.closeReason ?? "lost" });
        const stream = link.state === "connected" ? link.stream : null;
        if (stream && !state.stream) {
          keyframe = setTimeout(() => { if (!state.size) link.requestKeyframe(); }, 1_500);
          stats = setInterval(() => {
            if (!state.size) return;
            void link.stats().then(({ fps, rttMs }) => {
              if (!signal.aborted && fps !== null && rttMs !== null) show({ ...state, stats: { fps, ms: rttMs } });
            }).catch(() => undefined);
          }, 2_000);
        }
        show({ ...state, display: link.display, focus: link.focus, stream });
      };
      link.on("focus", sync);
      link.on("state", sync);
      link.on("stream", sync);
      link.on("display", sync);
      link.on("error", (error) => {
        if (signal.aborted) return;
        // Once streaming, the control channel reports rejected input batches without ending video.
        if (state.size) inputFailed();
        else fail(error);
      });
      sync();
    }).catch((cause) => fail(displayFailure(cause, machine)));
  }
  start();
  return {
    rendered(stream: NonNullable<DisplayLink["stream"]>, width: number, height: number) {
      if (stream !== state.stream || !current || !(width > 0 && height > 0)) return;
      if (!state.size) {
        clearTimeout(timeout);
        current.videoVisible?.();
        retries = 0;
      }
      show({ ...state, size: { width, height } });
    },
    send(events: DisplayInputEvent[]) {
      if (!current || !state.size || !current.control || !state.display?.input || state.display.needs?.includes("accessibility")) return;
      // Keep even escaped 512-character text chunks below the data-channel message limit.
      for (let offset = 0; offset < events.length; offset += 16) {
        const batch = events.slice(offset, offset + 16);
        if (current.sendInput(batch)) continue;
        if (!batch.every((event) => event.type === "pointer" && event.action === "move")) inputFailed();
        break;
      }
    },
    close() {
      clearTimeout(reconnect);
      cleanup();
    },
  };
}
