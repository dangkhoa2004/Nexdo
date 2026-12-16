import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Snowfall } from "@/components/layout/Snowfall";
import { DEFAULT_SETTINGS } from "@/domain/types";

describe("snowfall", () => {
  it("is on by default", () => {
    expect(DEFAULT_SETTINGS.snowfall).toBe(true);
  });

  it("renders a non-interactive canvas only when enabled", () => {
    const off = render(<Snowfall enabled={false} />);
    expect(off.container.querySelector("canvas")).toBeNull();
    off.unmount();

    const on = render(<Snowfall enabled />);
    const canvas = on.container.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(canvas).toHaveClass("pointer-events-none");
  });
});
