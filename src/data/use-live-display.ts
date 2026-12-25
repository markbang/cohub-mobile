import type { DisplayInputEvent, DisplayLink } from "@neta-art/cohub";
import { randomUUID } from "expo-crypto";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { isAppActive, subscribeAppActive } from "@/src/platform/app-lifecycle";
import { prepareDisplayRTC } from "@/src/platform/display-video";
import { useScreenVisible } from "@/src/ui/pane";
import { useAppActions } from "./context";
import { connecting, watchDisplay, type LiveDisplay } from "./live-display";

export type DisplayTarget =
  | { kind: "machine"; id: string; name: string }
  | { kind: "space"; id: string; spaceId: string; control: boolean };

export function useLiveDisplay(target: DisplayTarget, onInputError: () => void) {
  const { client } = useAppActions();
  const visible = useScreenVisible();
  const active = useSyncExternalStore(subscribeAppActive, isAppActive, () => false);
  const enabled = visible && active && !!client;
  const [state, setState] = useState<LiveDisplay>(connecting);
  const [attempt, setAttempt] = useState(0);
  const session = useRef<ReturnType<typeof watchDisplay> | null>(null);
  const reportError = useEffectEvent(onInputError);
  const { id, kind } = target;
  const name = target.kind === "machine" ? target.name : target.spaceId;
  const control = target.kind === "machine" || target.control;

  useEffect(() => {
    if (!enabled || !client) return;
    const connection = watchDisplay({
      machine: kind === "machine",
      open: async (signal) => {
        if (!await prepareDisplayRTC()) return null;
        if (signal.aborted) return null;
        return kind === "machine"
          ? client.machines.connectDisplay({ id, name }, signal, { videoOnly: true, randomUUID })
          : client.space(name).displays.connect(id, { signal, control });
      },
      update: setState,
      inputFailed: () => reportError(),
    });
    session.current = connection;
    return () => {
      session.current = null;
      connection.close();
      setState(connecting);
    };
  }, [attempt, client, control, enabled, id, kind, name]);

  return {
    ...(enabled ? state : connecting),
    retry: () => setAttempt((value) => value + 1),
    rendered: (stream: NonNullable<DisplayLink["stream"]>, width: number, height: number) => session.current?.rendered(stream, width, height),
    send: (events: DisplayInputEvent[]) => session.current?.send(events),
  };
}
