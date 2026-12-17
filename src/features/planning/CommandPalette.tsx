import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Dialog } from "@/components/ui/primitives";
import { useQuery } from "@tanstack/react-query";
import { useRepos } from "@/app/repo-context";
import { useUiStore } from "@/stores/ui-store";
import { useMessages } from "@/i18n/react";
import { planningMessages } from "./messages";

export function CommandPalette({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [open, setOpen]);
  return open ? <PaletteContent close={() => setOpen(false)} /> : null;
}

function PaletteContent({ close }: { close: () => void }) {
  const t = useMessages(planningMessages);
  const navigate = useNavigate();
  const quickAdd = useUiStore((s) => s.openQuickAdd);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(0);
  const { tasks } = useRepos();
  const needle = search.trim().toLocaleLowerCase();
  const { data: indexRows } = useQuery({
    queryKey: ["tasks", "palette"],
    queryFn: () => tasks.paletteIndex(),
    enabled: needle.length > 0,
    staleTime: Infinity,
    gcTime: 0,
  });
  const matches = useMemo(() => {
    const found: { id: string; title: string }[] = [];
    if (!needle || !indexRows) return found;
    for (const row of indexRows) {
      if (row.text.includes(needle)) found.push(row);
      if (found.length === 20) break;
    }
    return found;
  }, [needle, indexRows]);
  const commands = [
    { label: t.add, run: quickAdd },
    ...(
      [
        [t.dashboard, "/"],
        [t.myDay, "/my-tasks/today"],
        [t.tasks, "/my-tasks/all"],
        [t.calendar, "/calendar"],
        [t.projects, "/projects"],
        [t.focus, "/focus"],
        [t.stats, "/statistics"],
        [t.settings, "/settings"],
        [t.planning, "/planning"],
        [t.trash, "/trash"],
        [t.reports, "/focus-report"],
      ] as const
    ).map(([label, path]) => ({
      label,
      run: () => {
        void navigate(path);
      },
    })),
  ];
  const results = [
    ...commands.filter((command) => command.label.toLocaleLowerCase().includes(needle)),
    ...matches.map((task) => ({
      label: task.title,
      run: () => {
        void navigate("/my-tasks/all?task=" + encodeURIComponent(task.id));
      },
    })),
  ];
  const index = Math.min(selected, Math.max(0, results.length - 1));
  const execute = (i: number) => {
    const result = results[i];
    if (!result) return;
    close();
    result.run();
  };
  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value) close();
      }}
      title={t.palette}
    >
      <input
        autoFocus
        value={search}
        placeholder={t.search}
        aria-label={t.search}
        className="glass-chip w-full rounded-lg p-3 text-text-primary"
        onChange={(event) => {
          setSearch(event.target.value);
          setSelected(0);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setSelected((i) =>
              Math.max(0, Math.min(results.length - 1, i + (event.key === "ArrowDown" ? 1 : -1))),
            );
          } else if (event.key === "Enter") {
            event.preventDefault();
            execute(index);
          }
        }}
      />
      <div className="mt-3 flex max-h-80 flex-col gap-1 overflow-y-auto">
        {results.length === 0 && <p className="p-2 text-sm text-text-muted">{t.empty}</p>}
        {results.map((result, i) => (
          <button
            key={i}
            type="button"
            onMouseEnter={() => setSelected(i)}
            onClick={() => execute(i)}
            className={
              "rounded-lg px-3 py-2 text-left text-sm text-text-primary " +
              (i === index ? "bg-primary/20" : "")
            }
          >
            {result.label}
          </button>
        ))}
      </div>
    </Dialog>
  );
}
