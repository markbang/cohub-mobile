import { useEffect, useRef } from "react";
import type { VideoProps } from "./display-video";

export function prepareDisplayRTC(): boolean {
  return typeof RTCPeerConnection !== "undefined";
}

export function DisplayVideo({ stream, onSize }: VideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    video.srcObject = stream;
    return () => { video.srcObject = null; };
  }, [stream]);
  return <video ref={ref} autoPlay muted playsInline width="100%" height="100%"
    onResize={({ currentTarget }) => onSize(currentTarget.videoWidth, currentTarget.videoHeight)} />;
}
