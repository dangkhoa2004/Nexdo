import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRepos } from "@/app/repo-context";
import type { UserProfile } from "@/domain/profile";

export const PROFILE_KEY = ["profile"] as const;

export function useProfile() {
  const { profile } = useRepos();
  return useQuery({ queryKey: PROFILE_KEY, queryFn: () => profile.get(), staleTime: Infinity });
}

export function useSaveProfile() {
  const { profile } = useRepos();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UserProfile) => profile.save(input),
    onSuccess: (saved) => {
      qc.setQueryData(PROFILE_KEY, saved);
    },
  });
}
