import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AppContextMenu } from "@/components/layout/AppContextMenu";

describe("right-click menu", () => {
  afterEach(() => {
    cleanup();
  });

  it("replaces the browser menu: text fields get Nexdo's menu, other places get none", () => {
    render(
      <>
        <AppContextMenu />
        <input aria-label="Name" defaultValue="Khoa" />
        <p>Plain text</p>
      </>,
    );

    const plain = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    screen.getByText("Plain text").dispatchEvent(plain);
    expect(plain.defaultPrevented).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.contextMenu(screen.getByLabelText("Name"));
    const menu = screen.getByRole("menu", { name: "Text actions" });
    expect(screen.getByRole("menuitem", { name: "Paste" })).toBeEnabled();
    expect(screen.getByRole("menuitem", { name: "Select all" })).toBeEnabled();
    // Nothing is selected yet, so there is nothing to cut or copy.
    expect(screen.getByRole("menuitem", { name: "Copy" })).toBeDisabled();
    expect(menu).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
