import type { Machines, MachineFolders, MachinePort } from "@neta-art/cohub";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useAppActions } from "./context";
import { type AnyMachine } from "./machines";
import { useScreenQuery } from "./query";

/** The user's machines with the Spaces they serve, and machines shared with them. */
export const MACHINES_QUERY_KEY = ["machines", "list"] as const;
const MACHINES_LIST_POLL_MS = 15_000;
const MACHINE_DETAIL_POLL_MS = 4_000;

export function useMachines(intervalMs = MACHINES_LIST_POLL_MS) {
  const { client } = useAppActions();
  return useScreenQuery<Machines>({
    queryKey: MACHINES_QUERY_KEY,
    queryFn: () => client!.machines.list(),
    enabled: Boolean(client),
    staleTime: 5_000,
    intervalMs,
  });
}

export function findMachine(data: Machines | undefined, machineId: string | null | undefined): AnyMachine | null {
  if (!data || !machineId) return null;
  return data.machines.find((machine) => machine.id === machineId) ?? data.shared.find((machine) => machine.id === machineId) ?? null;
}

export function useMachine(machineId: string | null | undefined) {
  // Commands finish and screens come online without another list event; poll while the page is open.
  const query = useMachines(MACHINE_DETAIL_POLL_MS);
  return { query, machine: findMachine(query.data, machineId) };
}

export function machinePortsKey(machineName: string) {
  return ["machines", machineName, "ports"] as const;
}

export function useMachinePorts(machineName: string | null | undefined, enabled: boolean) {
  const { client } = useAppActions();
  return useScreenQuery<{ ports: MachinePort[] }>({
    queryKey: machinePortsKey(machineName ?? ""),
    queryFn: () => client!.machines.ports(machineName!),
    enabled: Boolean(client && machineName) && enabled,
    staleTime: 5_000,
  });
}

/** Browses the folders a machine allows; the owner may open any folder, a grantee only allowed ones. */
export function useMachineFolders(machineName: string, owned: boolean) {
  const { client } = useAppActions();
  const [trail, setTrail] = useState<string[]>([]);
  const path = trail.at(-1) ?? null;
  const query = useScreenQuery<MachineFolders>({
    queryKey: ["machines", machineName, "folders", path],
    queryFn: () => client!.machines.folders(machineName, path ?? undefined, { all: owned }),
    enabled: Boolean(client && machineName),
    staleTime: 5_000,
    retry: false,
  });
  return {
    trail,
    listing: query.data ?? null,
    loading: query.isFetching,
    error: query.error ? (query.error instanceof Error && query.error.message ? query.error.message : "") : null,
    open: (next: string[]) => setTrail(next),
    retry: () => void query.refetch(),
  };
}

/** Writes a list response the server just returned (rename, share, unserve) into every cached copy. */
export function useMachinesCache() {
  const queryClient = useQueryClient();
  return {
    update(data: Machines) {
      queryClient.setQueryData(MACHINES_QUERY_KEY, data);
      void queryClient.invalidateQueries({ queryKey: ["machines"] });
    },
    refresh() {
      return queryClient.invalidateQueries({ queryKey: ["machines"] });
    },
  };
}
