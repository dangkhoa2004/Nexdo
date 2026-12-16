import type { FocusSession } from "@/domain/types";
import type { DataStore } from "../storage/data-store";
import type { NexdoDocument } from "../storage/document";

export interface FocusTotals {
  sessions: number;
  focusMs: number;
}

export interface DailyFocus {
  day: string;
  sessions: number;
  focusMs: number;
}

/** Completed focus blocks between two local days (inclusive). Breaks and abandoned blocks are excluded. */
function completedFocus(doc: Readonly<NexdoDocument>, fromDay: string, toDay: string) {
  return doc.focusSessions.filter(
    (s) =>
      s.kind === "focus" &&
      s.outcome === "completed" &&
      s.localDay >= fromDay &&
      s.localDay <= toDay,
  );
}

export class FocusRepository {
  constructor(
    private readonly store: DataStore,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  async recordSession(session: Omit<FocusSession, "id">): Promise<FocusSession> {
    const saved: FocusSession = {
      id: this.newId(),
      ...session,
      plannedMs: Math.round(session.plannedMs),
      elapsedMs: Math.max(0, Math.round(session.elapsedMs)),
    };
    await this.store.mutate((doc) => {
      doc.focusSessions.push(saved);
    });
    return { ...saved };
  }

  recent(limit = 50): Promise<FocusSession[]> {
    return Promise.resolve(
      this.store.read((doc) =>
        [...doc.focusSessions]
          .sort((a, b) => b.endedAt.localeCompare(a.endedAt))
          .slice(0, limit)
          .map((s) => ({ ...s })),
      ),
    );
  }

  between(fromDay: string, toDay: string): Promise<FocusSession[]> {
    return Promise.resolve(
      this.store.read((doc) =>
        doc.focusSessions
          .filter((session) => session.localDay >= fromDay && session.localDay <= toDay)
          .map((session) => ({ ...session })),
      ),
    );
  }

  totals(fromDay: string, toDay: string): Promise<FocusTotals> {
    return Promise.resolve(
      this.store.read((doc) => {
        const sessions = completedFocus(doc, fromDay, toDay);
        return {
          sessions: sessions.length,
          focusMs: sessions.reduce((sum, s) => sum + s.elapsedMs, 0),
        };
      }),
    );
  }

  dailyFocus(fromDay: string, toDay: string): Promise<DailyFocus[]> {
    return Promise.resolve(
      this.store.read((doc) => {
        const byDay = new Map<string, DailyFocus>();
        for (const s of completedFocus(doc, fromDay, toDay)) {
          const row = byDay.get(s.localDay) ?? { day: s.localDay, sessions: 0, focusMs: 0 };
          row.sessions += 1;
          row.focusMs += s.elapsedMs;
          byDay.set(s.localDay, row);
        }
        return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
      }),
    );
  }
}
