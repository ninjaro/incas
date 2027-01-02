import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DataViews } from "./DataViews";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function View({ label }: { label: string }) {
  return (
    <DataViews
      section={label}
      items={[{ id: 1, label }]}
      keyFor={(item) => item.id}
      columns={["Label"]}
      renderCells={(item) => [item.label]}
      renderCard={(item) => <span>{item.label}</span>}
      empty="Empty"
    />
  );
}

describe("DataViews", () => {
  it("remembers the selected view per panel", async () => {
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key),
      setItem: (key: string, value: string) => stored.set(key, value),
    });
    const user = userEvent.setup();
    render(<><View label="First" /><View label="Second" /></>);
    const gridButtons = screen.getAllByRole("button", { name: "Cards" });
    await user.click(gridButtons[0]);
    expect(gridButtons[0]).toHaveAttribute("aria-pressed", "true");
    expect(gridButtons[1]).toHaveAttribute("aria-pressed", "false");
    expect(gridButtons[0]).toHaveClass("btn-primary");
    expect(gridButtons[1]).not.toHaveClass("btn-primary");
    expect(document.querySelectorAll(".admin-data-grid")).toHaveLength(1);
    cleanup();
    render(<View label="First" />);
    expect(screen.getByRole("button", { name: "Cards" })).toHaveAttribute("aria-pressed", "true");
  });
});
