import type { DisplayInputEvent, Machine, MachineRun, MachineSpace, MachineUser, SharedMachine } from "@neta-art/cohub";

export type AnyMachine = Machine | SharedMachine;

/** An owned Machine carries its grants; a shared one carries its owner instead. */
export function isOwnedMachine(machine: AnyMachine): machine is Machine {
  return "grants" in machine;
}

/** The `os` field a machine reports as a platform name a person reads. */
export function machinePlatformName(os: string | null | undefined): string {
  const value = os?.trim().toLowerCase() ?? "";
  if (value === "macos" || value === "darwin") return "macOS";
  if (value === "windows" || value === "win32") return "Windows";
  if (value === "linux") return "Linux";
  return os?.trim() || "";
}

export function machineUserLabel(user: Pick<MachineUser, "displayName" | "username" | "id">): string {
  return user.displayName?.trim() || (user.username ? `@${user.username}` : user.id.slice(0, 8));
}

export function isActiveMachineRun(run: Pick<MachineRun, "status">): boolean {
  return run.status === "pending" || run.status === "running";
}

export type MachineRunState = "pending" | "running" | "succeeded" | "failed" | "stopped";

export function machineRunState(run: Pick<MachineRun, "status" | "exitCode">): MachineRunState {
  if (run.status === "pending") return "pending";
  if (run.status === "running") return "running";
  if (run.status === "aborted") return "stopped";
  return run.exitCode === 0 ? "succeeded" : "failed";
}

export type MachineSpaceState = "serving" | "error" | "offline";

export function machineSpaceState(space: Pick<MachineSpace, "status">): MachineSpaceState {
  if (space.status === "serving") return "serving";
  if (space.status === "error") return "error";
  return "offline";
}

/** The last path segment of a folder, for a Space's default name. */
export function machineFolderName(path: string | null | undefined): string {
  return path?.split(/[\\/]/).filter(Boolean).at(-1) ?? "";
}

/** A filesystem root (or drive root) cannot itself be served as a Space. */
export function isMachineRootPath(path: string): boolean {
  return /^(?:[a-z]:)?[\\/]$/i.test(path);
}

/** The input a machine accepts outside a live connection: one click at 0–1 coordinates, or typed text. */
export type MachineDisplayInput = { type: "click"; x: number; y: number } | { type: "text"; text: string };

/** A machine screen lands a click on the primary pointer press and sends text as typed. */
export function machineInputsFromEvents(events: readonly DisplayInputEvent[]): MachineDisplayInput[] {
  const inputs: MachineDisplayInput[] = [];
  for (const event of events) {
    if (event.type === "pointer" && event.action === "down" && (event.button ?? "primary") === "primary") {
      inputs.push({ type: "click", x: event.x, y: event.y });
    } else if (event.type === "text" && event.text) {
      inputs.push({ type: "text", text: event.text });
    }
  }
  return inputs;
}

/** Ports a machine may open and a browser may open: 1–65535. */
export function parseMachinePort(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,5}$/.test(trimmed)) return null;
  const port = Number(trimmed);
  return port >= 1 && port <= 65535 ? port : null;
}
