import { useCallback, useEffect, useRef, useState } from "react";
import { useRepos } from "@/app/repo-context";
import {
  createTimer,
  elapsedMs,
  fromPersisted,
  isFinished,
  nextPhaseAfterFocus,
  pause,
  remainingMs,
  reset,
  setPhase,
  startOrResume,
  toPersisted,
  type FocusTimerState,
  type PersistedTimer,
} from "@/domain/focus-timer";
import type { FocusKind } from "@/domain/types";
import { toLocalDateString } from "@/domain/calendar-date";
import { sendNotification } from "@/infrastructure/tauri/platform";
import { defineMessages, messagesFor } from "@/i18n/core";

const notifyMessages = defineMessages({
  en: {
    focusDone: "Focus session complete",
    focusDoneBody: "Take a break. You earned it.",
    breakDone: "Break is over",
    breakDoneBody: "Ready for the next focus session?",
  },
  vi: {
    focusDone: "Đã xong phiên tập trung",
    focusDoneBody: "Nghỉ ngơi một chút nhé. Bạn xứng đáng.",
    breakDone: "Hết giờ nghỉ",
    breakDoneBody: "Sẵn sàng cho phiên tập trung tiếp theo chưa?",
  },
  zh: {
    focusDone: "专注时段已完成",
    focusDoneBody: "休息一下吧，你值得。",
    breakDone: "休息结束",
    breakDoneBody: "准备好开始下一次专注了吗？",
  },
});
import { invalidateDomains } from "@/hooks/data";
import { useQueryClient } from "@tanstack/react-query";

export const FOCUS_STATE_KEY = "focus.timer";

export interface FocusDurations {
  focusMs: number;
  shortMs: number;
  longMs: number;
  longEvery: number;
  notify: boolean;
}

interface PersistedFocus {
  timer: PersistedTimer;
  cycleFocus: number;
  taskId: string | null;
  startedAt: string | null;
}

interface LiveFocus {
  timer: FocusTimerState;
  cycleFocus: number;
  taskId: string | null;
  startedAt: string | null;
}

function durationFor(kind: FocusKind, d: FocusDurations): number {
  return kind === "focus" ? d.focusMs : kind === "short_break" ? d.shortMs : d.longMs;
}

/**
 * Pomodoro state machine bound to persisted storage.
 *
 * - Elapsed time comes from performance.now() while running (monotonic), never from counting ticks.
 * - Display refreshes follow the countdown's second boundaries and pause while hidden.
 * - State is written only on transitions (start, pause, reset, finish, skip), never per tick.
 * - Restart recovery uses the wall-clock delta from the persisted running segment.
 */
export function useFocusTimer(durations: FocusDurations, taskIdDefault: string | null = null) {
  const { settings, sessionsSource } = useFocusDeps();
  const qc = useQueryClient();
  const [live, setLive] = useState<LiveFocus | null>(null);
  const [, setTick] = useState(0);
  const ref = useRef<LiveFocus | null>(null);
  const durationsRef = useRef(durations);
  durationsRef.current = durations;

  const commit = useCallback(
    (next: LiveFocus) => {
      ref.current = next;
      setLive(next);
      const persisted: PersistedFocus = {
        timer: toPersisted(next.timer, Date.now()),
        cycleFocus: next.cycleFocus,
        taskId: next.taskId,
        startedAt: next.startedAt,
      };
      void settings.setRaw(FOCUS_STATE_KEY, JSON.stringify(persisted));
    },
    [settings],
  );

  // Load (and recover) once.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const raw = await settings.getRaw(FOCUS_STATE_KEY);
      if (cancelled) return;
      const d = durationsRef.current;
      let next: LiveFocus;
      if (raw) {
        const saved = JSON.parse(raw) as PersistedFocus;
        next = {
          timer: fromPersisted(saved.timer, Date.now(), performance.now()),
          cycleFocus: saved.cycleFocus,
          taskId: saved.taskId ?? taskIdDefault,
          startedAt: saved.startedAt,
        };
      } else {
        next = {
          timer: createTimer("focus", d.focusMs),
          cycleFocus: 0,
          taskId: taskIdDefault,
          startedAt: null,
        };
      }
      ref.current = next;
      setLive(next);
    })();
    return () => {
      cancelled = true;
    };
    // Loading is one-shot; later changes go through commit().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishingRef = useRef(false);
  const finishIfDone = useCallback(async () => {
    const cur = ref.current;
    if (!cur || finishingRef.current || !isFinished(cur.timer, performance.now())) return;
    finishingRef.current = true;
    try {
      await completeCurrent(cur);
    } finally {
      finishingRef.current = false;
    }
  }, [commit, qc, sessionsSource]);

  const completeCurrent = async (cur: LiveFocus) => {
    const d = durationsRef.current;
    const endedAt = new Date();
    const startedAt =
      cur.startedAt ?? new Date(endedAt.getTime() - cur.timer.durationMs).toISOString();
    await sessionsSource.recordSession({
      kind: cur.timer.kind,
      plannedMs: cur.timer.durationMs,
      elapsedMs: cur.timer.durationMs,
      outcome: "completed",
      taskId: cur.taskId,
      startedAt,
      endedAt: endedAt.toISOString(),
      localDay: toLocalDateString(endedAt),
    });
    const focusDone = cur.timer.kind === "focus";
    const cycleFocus = focusDone ? cur.cycleFocus + 1 : cur.cycleFocus;
    const nextKind = focusDone ? nextPhaseAfterFocus(cycleFocus, d.longEvery) : "focus";
    const next: LiveFocus = {
      timer: createTimer(nextKind, durationFor(nextKind, d)),
      cycleFocus,
      taskId: cur.taskId,
      startedAt: null,
    };
    commit(next);
    await invalidateDomains(qc, ["focus", "stats"]);
    if (d.notify) {
      await sendNotification(
        focusDone ? messagesFor(notifyMessages).focusDone : messagesFor(notifyMessages).breakDone,
        focusDone
          ? messagesFor(notifyMessages).focusDoneBody
          : messagesFor(notifyMessages).breakDoneBody,
      ).catch(() => false);
    }
  };

  // Refresh at the next displayed second. Hidden windows only need the completion deadline.
  const running = live?.timer.status === "running";
  useEffect(() => {
    if (!running) return;
    let id: number;
    const schedule = (redraw: boolean) => {
      window.clearTimeout(id);
      const timer = ref.current?.timer;
      if (timer?.status !== "running") return;
      const left = remainingMs(timer, performance.now());
      if (redraw && !document.hidden) setTick((t) => t + 1);
      if (left <= 0) {
        void finishIfDone();
        return;
      }
      const delay = document.hidden ? left : left % 1000 || 1000;
      id = window.setTimeout(refresh, Math.ceil(delay));
    };
    const refresh = () => schedule(true);
    schedule(false);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [running, finishIfDone]);

  const nowMono = performance.now();
  const timer = live?.timer;
  const remaining = timer ? remainingMs(timer, nowMono) : 0;
  const elapsed = timer ? elapsedMs(timer, nowMono) : 0;

  const start = () => {
    const cur = ref.current;
    if (!cur) return;
    const startedAt = cur.startedAt ?? new Date().toISOString();
    commit({ ...cur, timer: startOrResume(cur.timer, performance.now()), startedAt });
  };

  const pauseTimer = () => {
    const cur = ref.current;
    if (!cur) return;
    commit({ ...cur, timer: pause(cur.timer, performance.now()) });
  };

  const recordAbandoned = async (cur: LiveFocus) => {
    const e = elapsedMs(cur.timer, performance.now());
    if (e <= 0) return;
    const endedAt = new Date();
    await sessionsSource.recordSession({
      kind: cur.timer.kind,
      plannedMs: cur.timer.durationMs,
      elapsedMs: e,
      outcome: "abandoned",
      taskId: cur.taskId,
      startedAt: cur.startedAt ?? endedAt.toISOString(),
      endedAt: endedAt.toISOString(),
      localDay: toLocalDateString(endedAt),
    });
    await invalidateDomains(qc, ["focus"]);
  };

  const resetTimer = async () => {
    const cur = ref.current;
    if (!cur) return;
    await recordAbandoned(cur);
    commit({ ...cur, timer: reset(cur.timer), startedAt: null });
  };

  const skipBreak = async () => {
    const cur = ref.current;
    if (!cur || cur.timer.kind === "focus") return;
    await recordAbandoned(cur);
    const d = durationsRef.current;
    commit({
      timer: setPhase("focus", d.focusMs),
      cycleFocus: cur.cycleFocus,
      taskId: cur.taskId,
      startedAt: null,
    });
  };

  const setTask = (taskId: string | null) => {
    const cur = ref.current;
    if (!cur || cur.timer.status === "running") return;
    commit({ ...cur, taskId });
  };

  const chooseKind = (kind: FocusKind) => {
    const cur = ref.current;
    if (!cur || cur.timer.status === "running") return;
    const d = durationsRef.current;
    commit({ ...cur, timer: setPhase(kind, durationFor(kind, d)), startedAt: null });
  };

  // Keep an idle timer's duration in step with settings when the user changes them.
  useEffect(() => {
    const cur = ref.current;
    if (!cur || cur.timer.status !== "idle") return;
    const want = durationFor(cur.timer.kind, durations);
    if (want !== cur.timer.durationMs) commit({ ...cur, timer: setPhase(cur.timer.kind, want) });
    // Settings-driven sync only; commit identity changes with settings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durations.focusMs, durations.shortMs, durations.longMs]);

  return {
    loaded: live !== null,
    kind: timer?.kind ?? "focus",
    status: timer?.status ?? "idle",
    durationMs: timer?.durationMs ?? durations.focusMs,
    remainingMs: remaining,
    elapsedMs: elapsed,
    cycleFocus: live?.cycleFocus ?? 0,
    taskId: live?.taskId ?? null,
    start,
    pause: pauseTimer,
    reset: resetTimer,
    skipBreak,
    setTask,
    chooseKind,
  };
}

function useFocusDeps() {
  const repos = useRepos();
  return { settings: repos.settings, sessionsSource: repos.focus };
}
