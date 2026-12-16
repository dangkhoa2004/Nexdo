import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppProviders, createAppQueryClient } from "@/app/providers";
import { createRepositories, type Repositories } from "@/infrastructure/container";
import { ProfileGate } from "@/features/profile/ProfileGate";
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

async function renderGate(seed?: (repos: Repositories) => Promise<unknown>) {
  const { store } = await openMemoryStore();
  const repos = createRepositories(store);
  await seed?.(repos);
  render(
    <AppProviders repos={repos} queryClient={createAppQueryClient()}>
      <ProfileGate>
        <p>App content</p>
      </ProfileGate>
    </AppProviders>,
  );
  return repos;
}

async function pick(user: ReturnType<typeof userEvent.setup>, field: string, option: string) {
  await user.click(screen.getByRole("combobox", { name: field }));
  await user.click(await screen.findByRole("option", { name: option }));
}

describe("first-run profile", () => {
  afterEach(() => {
    cleanup();
  });

  it("asks for name and date of birth, then opens the app with the name in the title", async () => {
    const repos = await renderGate();
    const user = userEvent.setup();

    expect(await screen.findByRole("heading", { name: "Welcome to Nexdo" })).toBeInTheDocument();
    expect(screen.queryByText("App content")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Get started" }));
    expect(await screen.findByText("Enter your name.")).toBeInTheDocument();
    expect(screen.getByText("Choose a valid date of birth.")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Your name/), "Khoa");
    await pick(user, "Day", "20");
    await pick(user, "Month", "May");
    await pick(user, "Year", "2004");
    await user.click(screen.getByRole("button", { name: "Get started" }));

    expect(await screen.findByText("App content")).toBeInTheDocument();
    expect(await repos.profile.get()).toEqual({ name: "Khoa", birthDate: "2004-05-20" });
    expect(document.title).toBe("Nexdo | Khoa");
  });

  it("skips setup when a profile already exists", async () => {
    await renderGate((repos) => repos.profile.save({ name: "Linh", birthDate: "1999-01-02" }));
    expect(await screen.findByText("App content")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Welcome to Nexdo" })).not.toBeInTheDocument();
  });
});
