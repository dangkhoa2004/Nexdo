import { useQuery } from "@tanstack/react-query";
import { useRepos } from "@/app/repo-context";
import { addDays } from "@/domain/calendar-date";
import { focusHours } from "@/domain/planning";
import { localToday } from "@/hooks/data";
import { Card } from "@/components/ui/primitives";
import { useMessages } from "@/i18n/react";
import { planningMessages } from "./messages";

export function FocusReport() {
  const t = useMessages(planningMessages);
  const { focus } = useRepos();
  const today = localToday();
  const query = useQuery({
    queryKey: ["focus", "hourly", today],
    queryFn: () => focus.between(addDays(today, -29), today),
  });
  const hours = focusHours(query.data ?? []);
  const rate = (bucket: (typeof hours)[number]) =>
    bucket.attempts ? bucket.count / bucket.attempts : 0;
  const best = hours.reduce((a, b) =>
    b.count > 0 && (rate(b) > rate(a) || (rate(b) === rate(a) && b.count > a.count)) ? b : a,
  );
  const maxMinutes = Math.max(1, ...hours.map((bucket) => bucket.minutes));
  const hourLabel = (hour: number) => String(hour).padStart(2, "0") + ":00";
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-semibold text-text-primary">{t.reports}</h2>
      <p className="text-sm text-text-muted">{t.focusHint}</p>
      {query.isError ? (
        <p role="alert">{t.saveError}</p>
      ) : query.isPending ? (
        <p>…</p>
      ) : best.count === 0 ? (
        <p>{t.noFocus}</p>
      ) : (
        <>
          <p className="text-sm text-text-primary">
            {t.best} · {hourLabel(best.hour)} · {Math.round(rate(best) * 100)}%
          </p>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
            {hours.map((bucket) => (
              <div
                key={bucket.hour}
                className="flex flex-col items-center gap-1"
                title={
                  hourLabel(bucket.hour) +
                  " · " +
                  t.minutes(Math.round(bucket.minutes)) +
                  " · " +
                  t.sessions +
                  ": " +
                  String(bucket.count)
                }
              >
                <div className="flex h-24 w-full items-end rounded bg-white/5" aria-hidden="true">
                  <div
                    className="w-full rounded bg-primary"
                    style={{ height: String((bucket.minutes / maxMinutes) * 100) + "%" }}
                  />
                </div>
                <span className="text-xs text-text-muted">{hourLabel(bucket.hour)}</span>
                <span className="text-xs text-text-secondary">
                  {t.minutes(Math.round(bucket.minutes))}
                </span>
                <span className="text-xs text-text-muted">
                  {bucket.attempts ? String(Math.round(rate(bucket) * 100)) + "%" : "—"}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

export function FocusReportsPage() {
  const t = useMessages(planningMessages);
  return (
    <div className="h-full overflow-y-auto px-8 py-7">
      <h1 className="mb-4 text-xl font-semibold text-text-primary">{t.reports}</h1>
      <FocusReport />
    </div>
  );
}
