import { beforeAll, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { SegmentedControl, Select } from "@/components/ui/primitives";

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

function StatusForm({ onSubmit }: { onSubmit: (v: { status: string }) => void }) {
  const { register, handleSubmit, setValue, watch } = useForm<{ status: string }>({
    defaultValues: { status: "todo" },
  });
  watch("status"); // as TaskForm does for fields it sets programmatically
  return (
    <form onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
      <Select {...register("status")} aria-label="Status">
        <option value="todo">Todo</option>
        <option value="in_review">In Review</option>
        <option value="testing">Testing</option>
      </Select>
      <button
        type="button"
        onClick={() => {
          setValue("status", "in_review");
        }}
      >
        Set review
      </button>
      <button type="submit">Save</button>
    </form>
  );
}

describe("Select", () => {
  it("works with react-hook-form register: picking an option submits its value", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<StatusForm onSubmit={onSubmit} />);

    const trigger = screen.getByRole("combobox", { name: "Status" });
    expect(trigger).toHaveTextContent("Todo");

    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: "Testing" }));
    expect(trigger).toHaveTextContent("Testing");

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith({ status: "testing" }, expect.anything());
  });

  it("shows values written programmatically by react-hook-form's setValue", async () => {
    const user = userEvent.setup();
    render(<StatusForm onSubmit={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Set review" }));
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent("In Review");
  });

  it("works as a controlled select and supports an empty-string option", async () => {
    const user = userEvent.setup();
    const seen: string[] = [];
    function Controlled() {
      const [value, setValue] = useState("");
      return (
        <Select
          aria-label="Project"
          value={value}
          onChange={(e) => {
            seen.push(e.target.value);
            setValue(e.target.value);
          }}
        >
          <option value="">Inbox (no project)</option>
          <option value="p1">Work</option>
        </Select>
      );
    }
    render(<Controlled />);
    const trigger = screen.getByRole("combobox", { name: "Project" });
    expect(trigger).toHaveTextContent("Inbox (no project)");

    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: "Work" }));
    expect(seen).toEqual(["p1"]);
    expect(trigger).toHaveTextContent("Work");

    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: "Inbox (no project)" }));
    expect(seen).toEqual(["p1", ""]);
    expect(trigger).toHaveTextContent("Inbox (no project)");
  });
});

describe("SegmentedControl", () => {
  it("marks exactly one option as pressed and reports changes", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SegmentedControl
        label="Calendar view"
        value="month"
        options={[
          { value: "day", label: "Day" },
          { value: "week", label: "Week" },
          { value: "month", label: "Month" },
        ]}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole("button", { name: "Month" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Day" })).toHaveAttribute("aria-pressed", "false");
    await user.click(screen.getByRole("button", { name: "Week" }));
    expect(onChange).toHaveBeenCalledWith("week");
  });
});
