import { toLocalDateString } from "@/domain/calendar-date";
import { validateProfile, type UserProfile } from "@/domain/profile";
import type { DataStore } from "../storage/data-store";

export class ProfileRepository {
  constructor(
    private readonly store: DataStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** null until the first-run setup has been completed. */
  get(): Promise<UserProfile | null> {
    return Promise.resolve(this.store.read((doc) => (doc.profile ? { ...doc.profile } : null)));
  }

  async save(input: UserProfile): Promise<UserProfile> {
    const profile = validateProfile(input, toLocalDateString(this.now()));
    await this.store.mutate((doc) => {
      doc.profile = profile;
    });
    return { ...profile };
  }
}
