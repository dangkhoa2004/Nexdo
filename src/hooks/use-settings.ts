import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRepos } from "@/app/repo-context";
import { DEFAULT_SETTINGS, type AppSettings } from "@/domain/types";

export const SETTINGS_KEY = ["settings"] as const;

export function useSettings() {
  const { settings } = useRepos();
  return useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: () => settings.load(),
    placeholderData: DEFAULT_SETTINGS,
  });
}

export function useSaveSettings() {
  const { settings } = useRepos();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<AppSettings>) => {
      await settings.save(patch);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: SETTINGS_KEY }),
  });
}
