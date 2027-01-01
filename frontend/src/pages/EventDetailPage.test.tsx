import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { EventDescription } from "./EventDetailPage";

afterEach(cleanup);

describe("EventDescription", () => {
  it.each(["", "<p>  </p>", "<p>Hello &amp; welcome</p>", "<p><strong>Hello</strong> &amp; welcome</p>"])(
    "does not repeat the header for an empty or identical body: %s", body => {
      const { container } = render(<MemoryRouter><EventDescription bodyHtml={body} summary="Hello & welcome" /></MemoryRouter>);
      expect(container).toBeEmptyDOMElement();
    },
  );

  it("keeps details, links and photos after a repeated introduction", () => {
    const body = '<p>Announcement</p><p>More details</p><p><a href="/calendar">Announcement</a></p><img src="/photo" alt="Photo" />';
    render(<MemoryRouter><EventDescription bodyHtml={body} summary="Announcement" /></MemoryRouter>);
    expect(screen.getByText("More details")).toBeVisible();
    expect(screen.getByText("Announcement")).toHaveAttribute("href", "/calendar");
    expect(screen.getByRole("img", { name: "Photo" })).toBeVisible();
  });

  it("renders server-sanitized authored body HTML", () => {
    render(<MemoryRouter><EventDescription bodyHtml="<h2>Programme</h2><p>Welcome</p>" summary="Fallback" /></MemoryRouter>);

    expect(screen.getByRole("heading", { name: "Programme" })).toBeInTheDocument();
    expect(screen.queryByText("Fallback")).toBeNull();
  });
});
