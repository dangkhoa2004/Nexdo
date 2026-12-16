import { createContext, useContext } from "react";
import type { Repositories } from "@/infrastructure/container";

export const RepoContext = createContext<Repositories | null>(null);

export function useRepos(): Repositories {
  const repos = useContext(RepoContext);
  if (!repos) throw new Error("useRepos must be used inside <AppProviders>.");
  return repos;
}
