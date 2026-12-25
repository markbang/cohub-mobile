import { isRunningInExpoGo } from "expo";
import type { DisplayLink } from "@neta-art/cohub";

type WebRTC = typeof import("react-native-webrtc");
export type VideoProps = {
  stream: NonNullable<DisplayLink["stream"]>;
  onSize: (width: number, height: number) => void;
};

let rtc: WebRTC | undefined;

export async function prepareDisplayRTC(): Promise<boolean> {
  if (isRunningInExpoGo()) return false;
  if (!rtc) {
    rtc = await import("react-native-webrtc");
    // The SDK needs only these constructors, not getUserMedia or screen capture.
    Object.assign(globalThis, { RTCPeerConnection: rtc.RTCPeerConnection, MediaStream: rtc.MediaStream });
  }
  return true;
}

export function DisplayVideo({ stream, onSize }: VideoProps) {
  if (!rtc || !(stream instanceof rtc.MediaStream)) return null;
  const { RTCView } = rtc;
  return <RTCView
    streamURL={stream.toURL()}
    objectFit="contain"
    style={{ flex: 1 }}
    onDimensionsChange={({ nativeEvent }) => onSize(nativeEvent.width, nativeEvent.height)}
  />;
}
