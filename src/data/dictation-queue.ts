type Dictation = { id: string; audio: string[]; phase: "waiting" | "starting" | "ready" | "finishing"; stopped: boolean };
type VoiceEvent = { type?: string; requestId?: string; payload?: { text?: unknown; message?: unknown } };
type Options = {
  connect: () => WebSocket;
  token: () => Promise<string | null>;
  partial: (id: string, text: string) => void;
  final: (text: string) => void;
  done: (id: string) => void;
  fail: (error: unknown) => void;
};

// The gateway accepts one recognition session at a time. Capture for the next one can already be live.
export function createDictationQueue(options: Options) {
  const queue: Dictation[] = [];
  let socket: WebSocket | null = null;
  let authenticated = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let lastEvent = 0;

  function close() {
    clearTimeout(timer);
    clearInterval(heartbeat);
    const old = socket;
    socket = null;
    authenticated = false;
    queue.length = 0;
    old?.close();
  }
  function fail(error?: unknown) {
    const pending = queue.length;
    close();
    if (pending) options.fail(error);
  }
  function deadline() {
    clearTimeout(timer);
    timer = setTimeout(() => fail(), 15_000);
  }
  function send(type: string, requestId?: string, payload?: object) {
    try { socket?.send(JSON.stringify({ type, requestId, payload })); }
    catch (error) { fail(error); }
  }
  function pump() {
    const head = queue[0];
    if (!head) {
      clearTimeout(timer);
      timer = setTimeout(close, 30_000);
      return;
    }
    if (!authenticated) return;
    if (head.phase === "waiting") {
      head.phase = "starting";
      deadline();
      send("asr.start", head.id);
    } else if (head.phase === "ready") {
      for (const audio of head.audio) send("asr.audio", head.id, { audio });
      head.audio.length = 0;
      if (head.stopped) {
        head.phase = "finishing";
        deadline();
        send("asr.stop", head.id);
      }
    }
  }
  function receive(event: VoiceEvent) {
    lastEvent = Date.now();
    if (event.type === "system.auth.ok") {
      authenticated = true;
      heartbeat = setInterval(() => {
        if (Date.now() - lastEvent > 25_000) fail();
        else send("ping");
      }, 10_000);
      pump();
      return;
    }
    const head = queue[0];
    if (!head || (event.requestId && event.requestId !== head.id)) return;
    const text = typeof event.payload?.text === "string" ? event.payload.text : "";
    switch (event.type) {
      case "asr.started":
        if (head.phase !== "starting") return;
        clearTimeout(timer);
        head.phase = "ready";
        pump();
        break;
      case "asr.partial": if (!head.stopped) options.partial(head.id, text); break;
      case "asr.final":
        options.partial(head.id, "");
        if (text.trim()) options.final(text.trim());
        break;
      case "asr.done":
        queue.shift();
        options.done(head.id);
        pump();
        break;
      case "asr.error": fail(typeof event.payload?.message === "string" ? new Error(event.payload.message) : undefined); break;
    }
  }
  function connect() {
    const ws = options.connect();
    socket = ws;
    deadline();
    const token = options.token();
    void token.catch((error) => { if (socket === ws) fail(error); });
    ws.onopen = () => void token.then((value) => {
      if (socket !== ws) return;
      if (value) send("auth", undefined, { token: value });
      else fail();
    }, () => undefined);
    ws.onmessage = ({ data }) => {
      if (socket !== ws) return;
      try { receive(JSON.parse(String(data))); } catch { fail(); }
    };
    ws.onclose = ws.onerror = () => { if (socket === ws) fail(); };
  }
  return {
    start(id: string) {
      if (!queue.length) {
        clearTimeout(timer);
        if (socket && Date.now() - lastEvent > 25_000) close();
      }
      queue.push({ id, phase: "waiting", stopped: false, audio: [] });
      if (socket) pump();
      else try { connect(); } catch (error) { fail(error); }
    },
    audio(id: string, audio: string) {
      const session = queue.at(-1);
      if (!session || session.id !== id || session.stopped) return;
      session.audio.push(audio);
      if (session === queue[0]) pump();
    },
    stop(id: string) {
      const session = queue.find((item) => item.id === id);
      if (!session) return;
      session.stopped = true;
      pump();
    },
    close,
  };
}
