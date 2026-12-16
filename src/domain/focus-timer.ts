/**
 * Focus timer state machine.
 *
 * Accuracy: while the app is running, elapsed time is measured with a monotonic clock
 * (performance.now) and never by counting JavaScript interval ticks. The rendered
 * countdown is derived from elapsed time, so a throttled or suspended timer callback
 * cannot make the timer drift.
 *
 * Recovery: the persisted form stores accumulated time plus the wall-clock instant at which
 * a running segment began. After a restart or suspension, the wall-clock delta is added
 * (clamped at zero to tolerate clock moves backwards). This is the documented policy.
 */
import type { FocusKind } from "./types";

export type TimerStatus = "idle" | "running" | "paused";

export interface FocusTimerState {
  kind: FocusKind;
  durationMs: number;
  status: TimerStatus;
  /** Time accumulated in completed running segments. */
  accumulatedMs: number;
  /** Monotonic clock value when the current running segment started, else null. */
  runningSinceMono: number | null;
}

export interface PersistedTimer {
  kind: FocusKind;
  durationMs: number;
  status: TimerStatus;
  accumulatedMs: number;
  /** Wall-clock epoch ms when the current running segment started, else null. */
  runningSinceWall: number | null;
}

export function createTimer(kind: FocusKind, durationMs: number): FocusTimerState {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    throw new RangeError("Timer duration must be a positive number of milliseconds.");
  }
  return { kind, durationMs, status: "idle", accumulatedMs: 0, runningSinceMono: null };
}

export function elapsedMs(state: FocusTimerState, nowMono: number): number {
  const running =
    state.status === "running" && state.runningSinceMono !== null
      ? Math.max(0, nowMono - state.runningSinceMono)
      : 0;
  return state.accumulatedMs + running;
}

export function remainingMs(state: FocusTimerState, nowMono: number): number {
  return Math.max(0, state.durationMs - elapsedMs(state, nowMono));
}

export function isFinished(state: FocusTimerState, nowMono: number): boolean {
  return state.status !== "idle" && remainingMs(state, nowMono) === 0;
}

export function startOrResume(state: FocusTimerState, nowMono: number): FocusTimerState {
  if (state.status === "running") return state;
  return { ...state, status: "running", runningSinceMono: nowMono };
}

export function pause(state: FocusTimerState, nowMono: number): FocusTimerState {
  if (state.status !== "running") return state;
  return {
    ...state,
    status: "paused",
    accumulatedMs: elapsedMs(state, nowMono),
    runningSinceMono: null,
  };
}

/** Resets elapsed time and returns to idle, keeping the same phase and duration. */
export function reset(state: FocusTimerState): FocusTimerState {
  return { ...state, status: "idle", accumulatedMs: 0, runningSinceMono: null };
}

/** Changes the phase; the previous phase's progress is discarded by the caller when needed. */
export function setPhase(kind: FocusKind, durationMs: number): FocusTimerState {
  return createTimer(kind, durationMs);
}

export function toPersisted(state: FocusTimerState, nowWall: number): PersistedTimer {
  const running = state.status === "running";
  return {
    kind: state.kind,
    durationMs: state.durationMs,
    status: state.status,
    accumulatedMs: elapsedMs(state, state.runningSinceMono ?? 0),
    runningSinceWall: running ? nowWall : null,
  };
}

/**
 * Rebuilds a live timer after a restart or suspension. A running timer keeps counting using
 * wall-clock time that passed while the app was not running.
 */
export function fromPersisted(
  persisted: PersistedTimer,
  nowWall: number,
  nowMono: number,
): FocusTimerState {
  if (persisted.status !== "running" || persisted.runningSinceWall === null) {
    return {
      kind: persisted.kind,
      durationMs: persisted.durationMs,
      status: persisted.status,
      accumulatedMs: persisted.accumulatedMs,
      runningSinceMono: null,
    };
  }
  const gone = Math.max(0, nowWall - persisted.runningSinceWall);
  return {
    kind: persisted.kind,
    durationMs: persisted.durationMs,
    status: "running",
    accumulatedMs: persisted.accumulatedMs + gone,
    runningSinceMono: nowMono,
  };
}

/** Picks the next phase after a finished focus block. */
export function nextPhaseAfterFocus(
  completedFocusCount: number,
  longBreakEvery: number,
): FocusKind {
  return longBreakEvery > 0 && completedFocusCount % longBreakEvery === 0
    ? "long_break"
    : "short_break";
}
