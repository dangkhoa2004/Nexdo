import { describe, expect, it, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider } from "react-router";
import { AppProviders, createAppQueryClient } from "@/app/providers";
import { createTestRouter } from "@/app/router";
import { createRepositories, type Repositories } from "@/infrastructure/container";
import type { TaskInput } from "@/domain/task-rules";
import { openMemoryStore } from "../support/memory-data-file";

/** Renders the real router and providers against an in-memory data file. */
async function renderApp(
  path: string,
  seed: (repos: Repositories) => Promise<void> = async () => {},
): Promise<{ repos: Repositories }> {
  const { store } = await openMemoryStore();
  const repos = createRepositories(store);
  await seed(repos); // seed before rendering so the first query already sees the data
  const router = createTestRouter([path]);
  render(
    <AppProviders repos={repos} queryClient={createAppQueryClient()}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { repos };
}

function taskInput(over: Partial<TaskInput> = {}): TaskInput {
  return {
    title: "Seeded task",
    description: null,
    status: "todo",
    priority: "none",
    projectId: null,
    dueDate: null,
    dueTime: null,
    startDate: null,
    reminderOffsetMinutes: null,
    recurrence: null,
    tags: [],
    ...over,
  };
}

describe("app UI", () => {
  afterEach(() => {
    cleanup();
  });

  it("quick add creates a task that appears in the Inbox list", async () => {
    const ctx = await renderApp("/my-tasks/inbox");
    const user = userEvent.setup();

    const input = await screen.findByLabelText("Add a task");
    await user.type(input, "Buy milk{Enter}");

    expect(await screen.findByText("Buy milk")).toBeInTheDocument();
    const saved = await ctx.repos.tasks.list({});
    expect(saved.map((t) => t.title)).toContain("Buy milk");
  });

  it("shows tasks already stored in the database", async () => {
    await renderApp("/my-tasks/all", async (repos) => {
      await repos.tasks.create(taskInput({ title: "Pay rent" }));
    });

    // The page loads asynchronously; the task must render from the stored data.
    expect(await screen.findByText("Pay rent", {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it("highlights only the calendar view being shown, not every calendar link", async () => {
    await renderApp("/calendar");
    const user = userEvent.setup();
    const nav = await screen.findByRole("navigation", { name: "Main navigation" });
    const link = (name: string) => within(nav).getByRole("link", { name });

    // "/calendar" shows the month view by default.
    expect(link("Month View")).toHaveAttribute("aria-current", "page");
    for (const name of ["Calendar", "Day View", "Week View"]) {
      expect(link(name)).not.toHaveAttribute("aria-current");
    }

    await user.click(link("Week View"));
    expect(link("Week View")).toHaveAttribute("aria-current", "page");
    for (const name of ["Calendar", "Day View", "Month View"]) {
      expect(link(name)).not.toHaveAttribute("aria-current");
    }
  });

  it("navigates to the Settings page from the sidebar", async () => {
    await renderApp("/");
    const user = userEvent.setup();

    const link = await screen.findByRole("link", { name: /settings/i }, { timeout: 5000 });
    await user.click(link);

    expect(
      await screen.findByRole("heading", { name: /settings/i }, { timeout: 5000 }),
    ).toBeInTheDocument();
  });

  it("opens the command palette with Ctrl+K and navigates to smart planning", async () => {
    await renderApp("/my-tasks/inbox");
    const user = userEvent.setup();
    await screen.findByRole("navigation", { name: "Main navigation" });
    await user.keyboard("{Control>}k{/Control}");
    const search = await screen.findByRole("textbox", { name: /search commands or tasks/i });
    await user.type(search, "Smart planning{Enter}");
    expect(await screen.findByRole("heading", { name: "Smart planning" })).toBeInTheDocument();
  });

  it("persists the daily energy setting", async () => {
    const ctx = await renderApp("/planning");
    await screen.findByLabelText("Today's energy");
    const nativeSelect = document.querySelector('select[aria-hidden="true"]');
    expect(nativeSelect).not.toBeNull();
    fireEvent.change(nativeSelect as HTMLSelectElement, { target: { value: "low" } });
    await waitFor(async () => {
      expect(await ctx.repos.settings.getRaw("smart-planning")).toContain('"energy":"low"');
    });
  });

  it("shows every occurrence of a weekly task on the month calendar", async () => {
    await renderApp("/calendar?view=month&date=2026-12-01", async (repos) => {
      await repos.tasks.create(
        taskInput({
          title: "Repeat English",
          dueDate: "2026-12-17",
          recurrence: { frequency: "weekly", interval: 1, weekdays: [4, 6], endDate: null },
        }),
      );
    });
    // The five-week grid for December 2026 ends on 3 January: Thursdays and Saturdays on
    // 17, 19, 24, 26 and 31 December, and 2 January.
    expect(await screen.findAllByText("Repeat English")).toHaveLength(6);
  });

  it("restores a deleted task from the trash", async () => {
    let taskId = "";
    const ctx = await renderApp("/trash", async (repos) => {
      const task = await repos.tasks.create(taskInput({ title: "Recover this" }));
      taskId = task.id;
      await repos.tasks.delete(task.id);
    });
    expect(await screen.findByText("Recover this")).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Restore" }));
    expect(await ctx.repos.tasks.get(taskId)).toMatchObject({ title: "Recover this" });
    expect(await screen.findByText("Trash is empty")).toBeInTheDocument();
  });
});
