import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { agentListInput } from "@/lib/device-agent";
import { getDeviceAgents } from "@/lib/device-agent.functions";
import { useFleet } from "./use-fleet";
import { useFleetReadings } from "./use-fleet-readings";

export function useFleetMonitor(userId: string | null, ready: boolean) {
  const fleet = useFleet(userId, ready);
  const listAgents = useServerFn(getDeviceAgents);
  const agents = useQuery({
    queryKey: ["device-agents", userId],
    queryFn: () => listAgents(agentListInput()),
    enabled: ready && !!userId,
    staleTime: 10000,
    refetchInterval: 10000,
    retry: false,
  });
  const reading = useFleetReadings(fleet.devices, fleet.ready);
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    await Promise.allSettled([
      reading.refresh(),
      ...(userId ? [fleet.reload(), agents.refetch()] : []),
    ]);
    setRefreshing(false);
  }

  return { fleet, agents, reading, refresh, refreshing: refreshing || reading.refreshing };
}
