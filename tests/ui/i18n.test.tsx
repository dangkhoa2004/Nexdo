import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider } from "react-router";
import { AppProviders, createAppQueryClient } from "@/app/providers";
import { createTestRouter } from "@/app/router";
import { createRepositories, type Repositories } from "@/infrastructure/container";
import { translateError } from "@/i18n/common";
import { resolveLanguage, setActiveLanguage } from "@/i18n/core";
import type { TaskInput } from "@/domain/task-rules";
import { openMemoryStore } from "../support/memory-data-file";

// Radix Select uses pointer capture, scrollIntoView and ResizeObserver, which jsdom lacks.
beforeAll(() => {
  const stub = (name: string, value: () => unknown) => {
    if (!(name in Element.prototype)) {
      Object.defineProperty(Element.prototype, name, { value, configurable: true, writable: true });
    }
  };
  stub("hasPointerCapture", () => false);
  stub("setPointerCapture", () => undefined);
  stub("releasePointerCapture", () => undefined);
  stub("scrollIntoView", () => undefined);
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

async function renderApp(
  path: string,
  seed: (repos: Repositories) => Promise<void> = async () => {},
): Promise<{ repos: Repositories }> {
  const { store } = await openMemoryStore();
  const repos = createRepositories(store);
  await seed(repos);
  render(
    <AppProviders repos={repos} queryClient={createAppQueryClient()}>
      <RouterProvider router={createTestRouter([path])} />
    </AppProviders>,
  );
  return { repos };
}

function taskInput(over: Partial<TaskInput>): TaskInput {
  return {
    title: "Task",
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

describe("languages", () => {
  afterEach(() => {
    cleanup();
    setActiveLanguage("en");
  });

  it("resolves the system language and explicit choices", () => {
    expect(resolveLanguage("vi")).toBe("vi");
    expect(resolveLanguage("zh")).toBe("zh");
    // jsdom reports en-US.
    expect(resolveLanguage("system")).toBe("en");
  });

  it("translates storage and validation errors, keeping details", () => {
    expect(translateError("Could not save your data: disk full", "vi")).toBe(
      "Không thể lưu dữ liệu: disk full",
    );
    expect(translateError("Could not save your data: disk full", "zh")).toBe(
      "无法保存数据：disk full",
    );
    expect(translateError("Could not save your data: disk full", "en")).toBe(
      "Could not save your data: disk full",
    );
    expect(translateError("Something nobody translated", "vi")).toBe("Something nobody translated");
  });

  it("switches the whole interface when the language setting changes", async () => {
    await renderApp("/settings");
    const user = userEvent.setup();

    const select = await screen.findByRole("combobox", { name: "Language" }, { timeout: 5000 });
    await user.click(select);
    await user.click(await screen.findByRole("option", { name: "Tiếng Việt" }));

    expect(
      await screen.findByRole("heading", { name: "Cài đặt", level: 1 }, { timeout: 5000 }),
    ).toBeInTheDocument();
    const nav = screen.getByRole("navigation");
    expect(within(nav).getByRole("link", { name: "Lịch" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("vi");
  });
});

describe("month calendar", () => {
  afterEach(() => {
    cleanup();
    setActiveLanguage("en");
  });

  it("draws a Google-style month: weekday labels in the first row, all-day bars and timed items", async () => {
    await renderApp("/calendar?view=month&date=2026-12-10", async (repos) => {
      await repos.settings.save({ language: "vi", weekStart: 1 });
      await repos.tasks.create(taskInput({ title: "Ôn thi", dueDate: "2026-12-10" }));
      await repos.tasks.create(
        taskInput({ title: "Tiếng Trung", dueDate: "2026-12-10", dueTime: "19:30" }),
      );
    });

    const grid = await screen.findByRole("grid", { name: "Tháng" }, { timeout: 5000 });
    const cells = within(grid).getAllByRole("gridcell");
    // December 2026 starts on a Tuesday; with Monday first the grid needs 5 weeks.
    expect(cells).toHaveLength(35);
    const cell = (i: number): HTMLElement => {
      const found = cells[i];
      if (!found) throw new Error(`No cell ${String(i)}`);
      return found;
    };
    expect(within(cell(0)).getByText("THỨ 2")).toBeInTheDocument();
    expect(within(cell(6)).getByText("CN")).toBeInTheDocument();
    // Second-row cells carry no weekday label.
    expect(within(cell(7)).queryByText("THỨ 2")).toBeNull();

    const day = cells.find((c) => c.getAttribute("aria-label")?.includes("2 công việc"));
    if (!day) throw new Error("No cell with two tasks");
    // The month is in the past relative to the real clock, so items carry a hidden "(quá hạn)" note.
    const items = within(day)
      .getAllByRole("button")
      .map((b) => (b.textContent ?? "").replace("(quá hạn)", ""));
    // The untimed task comes first as a bar; the timed one shows its time before the title.
    expect(items).toEqual(expect.arrayContaining(["Ôn thi", "19:30Tiếng Trung"]));
    expect(items.indexOf("Ôn thi")).toBeLessThan(items.indexOf("19:30Tiếng Trung"));
  });
});
