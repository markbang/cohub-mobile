import { fromUint8Array } from "js-base64";
import { requestRecordingPermissionsAsync, useAudioStream } from "expo-audio";
import { randomUUID } from "expo-crypto";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { config } from "@/src/config";
import { createDictationQueue } from "@/src/data/dictation-queue";
import { translate } from "@/src/i18n/core";

type VoiceCallbacks = {
  getAccessToken: () => Promise<string | null>;
  onFinal: (text: string) => void;
};
type VoicePhase = "idle" | "starting" | "recording";

function voiceErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message.trim() : "";
  if (/AudioStream|shared object|already released|cannot be cast/i.test(message)) return translate("voice.becameUnavailable");
  return message || translate("voice.serviceUnavailable");
}

export const voiceInputAvailable = Platform.OS !== "web";

export function useNativeVoiceInput({ getAccessToken, onFinal }: VoiceCallbacks) {
  const callbacks = useRef({ getAccessToken, onFinal });
  useEffect(() => { callbacks.current = { getAccessToken, onFinal }; }, [getAccessToken, onFinal]);
  const owner = useRef<string | null>(null);
  const live = useRef(false);
  const starting = useRef(false);
  const mounted = useRef(true);
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [partial, setPartial] = useState("");
  const [error, setError] = useState<string | null>(null);
  const queueRef = useRef<ReturnType<typeof createDictationQueue> | null>(null);
  const { stream } = useAudioStream({
    sampleRate: 16_000, channels: 1, encoding: "int16",
    onBuffer: (buffer) => {
      if (owner.current) queueRef.current?.audio(owner.current, fromUint8Array(new Uint8Array(buffer.data)));
    },
  });

  const release = useCallback((id: string) => {
    if (owner.current !== id) return;
    owner.current = null;
    if (live.current) {
      live.current = false;
      try { stream.stop(); } catch (cause) { setError(voiceErrorMessage(cause)); }
    }
    setPartial("");
    setPhase("idle");
  }, [stream]);

  useEffect(() => {
    const queue = createDictationQueue({
      connect: () => new WebSocket(config.gatewayOrigin.replace(/\/ws$/, "/asr/ws")),
      token: () => callbacks.current.getAccessToken(),
      partial: (id, text) => { if (owner.current === id) setPartial(text); },
      final: (text) => callbacks.current.onFinal(text),
      done: release,
      fail: (cause) => {
        if (owner.current) release(owner.current);
        setError(voiceErrorMessage(cause));
      },
    });
    mounted.current = true;
    queueRef.current = queue;
    return () => {
      mounted.current = false;
      owner.current = null;
      live.current = false;
      queueRef.current = null;
      queue.close();
      // Expo releases its shared stream on unmount; stopping it here races that release.
    };
  }, [release]);

  const start = useCallback(async () => {
    const queue = queueRef.current;
    if (!queue || owner.current || starting.current) return;
    const id = randomUUID();
    starting.current = true;
    owner.current = id;
    setPhase("starting");
    setError(null);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (owner.current !== id) return;
      if (!permission.granted) throw new Error(translate("voice.micPermission"));
      queue.start(id);
      if (owner.current !== id) return;
      await stream.start();
      if (!mounted.current) return;
      if (owner.current !== id) { stream.stop(); return; }
      live.current = true;
      setPhase("recording");
    } catch (cause) {
      if (owner.current !== id) return;
      release(id);
      queue.stop(id);
      setError(voiceErrorMessage(cause));
    } finally {
      starting.current = false;
    }
  }, [release, stream]);

  const stop = useCallback(() => {
    const id = owner.current;
    if (!id) return;
    release(id);
    queueRef.current?.stop(id);
  }, [release]);

  return { start, stop, isStarting: phase === "starting", isRecording: phase === "recording", partial, error };
}
