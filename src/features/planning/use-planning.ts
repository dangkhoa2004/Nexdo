import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRepos } from "@/app/repo-context";
import { parsePlanningState, type EnergyLevel, type PlanningState } from "@/domain/planning";
import { localToday } from "@/hooks/data";

const KEY = "smart-planning";

export function usePlanning() {
  const { settings } = useRepos();
  const client = useQueryClient();
  const day = localToday();
  const query = useQuery({
    queryKey: ["planning", day],
    queryFn: async () => parsePlanningState(await settings.getRaw(KEY), day),
  });
  const update = useMutation({
    mutationFn: (change: { energy: EnergyLevel } | { taskId: string; energy: EnergyLevel }) =>
      settings.updateRaw(KEY, (raw) => {
        const state: PlanningState = parsePlanningState(raw, localToday());
        if ("taskId" in change) state.taskEnergy[change.taskId] = change.energy;
        else state.energy = change.energy;
        return JSON.stringify(state);
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["planning"] }),
  });
  return { ...query, update };
}
