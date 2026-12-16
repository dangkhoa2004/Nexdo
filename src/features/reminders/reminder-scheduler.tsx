import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRepos } from "@/app/repo-context";
import { invalidateDomains } from "@/hooks/data";
import { sendNotification } from "@/infrastructure/tauri/platform";
import { defineMessages, messagesFor } from "@/i18n/core";

const messages = defineMessages({
  en: { title: "Nexdo reminder" },
  vi: { title: "Nhắc nhở từ Nexdo" },
  zh: { title: "Nexdo 提醒" },
});

/** Longest single wait. Keeps the timer well inside browser/OS limits and re-checks regularly. */
const MAX_WAIT_MS = 60 * 60 * 1000;
/** Coalesces bursts of cache updates into one reschedule. */
const DEBOUNCE_MS = 300;

/**
 * Local reminder scheduler (see docs/FEATURES.md, "Reminders").
 *
 * Strategy: a single timer is armed for the earliest pending fire time, capped at one hour.
 * It is also re-checked when the window regains focus and when task data changes. Reminders are
 * marked fired BEFORE the notification is shown, so a reminder is delivered at most once even if
 * the notification call fails. Reminders only fire while Nexdo is running; the app keeps running
 * in the tray when its window is closed (default), but it is not a background service.
 */
export function ReminderScheduler() {
  const { tasks } = useRepos();
  const qc = useQueryClient();

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let pending = false;

    const schedule = (ms: number) => {
      if (disposed) return;
      clearTimeout(timer);
      timer = setTimeout(() => void check(), ms);
    };

    const check = async (): Promise<void> => {
      if (disposed) return;
      if (running) {
        pending = true;
        return;
      }
      running = true;
      try {
        const now = new Date();
        const due = await tasks.dueReminders(now.toISOString());
        for (const reminder of due) {
          await tasks.markReminderFired(reminder.taskId);
          await sendNotification(messagesFor(messages).title, reminder.title);
        }
        if (due.length > 0) await invalidateDomains(qc, ["tasks"]);
        const next = await tasks.nextReminderAt(new Date().toISOString());
        const wait = next ? Date.parse(next) - Date.now() : MAX_WAIT_MS;
        schedule(Math.min(MAX_WAIT_MS, Math.max(1_000, wait)));
      } catch {
        // Retry later; a transient database error must not stop the scheduler for good.
        schedule(MAX_WAIT_MS);
      } finally {
        running = false;
        if (pending && !disposed) {
          pending = false;
          void check();
        }
      }
    };

    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);

    const unsubscribe = qc.getQueryCache().subscribe((event) => {
      const queryKey: unknown = (event.query as { queryKey?: unknown }).queryKey;
      if (!Array.isArray(queryKey)) return;
      const head: unknown = queryKey[0];
      if (head !== "tasks") return;
      clearTimeout(debounce);
      debounce = setTimeout(() => void check(), DEBOUNCE_MS);
    });

    void check();

    return () => {
      disposed = true;
      clearTimeout(timer);
      clearTimeout(debounce);
      window.removeEventListener("focus", onFocus);
      unsubscribe();
    };
  }, [tasks, qc]);

  return null;
}
