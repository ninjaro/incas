import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SessionProvider } from "../auth/SessionContext";
import { DataProviderProvider } from "../data/DataProviderContext";
import { DemoDataProvider } from "../data/DemoDataProvider";
import { LocaleProvider } from "../i18n/LocaleContext";
import { TandemFormPage } from "./TandemFormPage";

afterEach(cleanup);

it.each(["click", "Enter", "Space", "classic"])("requires an explicit Tandem submission with %s", async mode => {
  const provider = new DemoDataProvider();
  const classic = mode === "classic";
  if (classic) await provider.unlock("demo-review");
  const submit = vi.spyOn(provider, "submitTandem");
  const user = userEvent.setup();
  const { container } = render(
    <DataProviderProvider provider={provider}>
      <LocaleProvider>
        <SessionProvider>
          <MemoryRouter initialEntries={[classic ? "/tandem?previewTheme=classic" : "/tandem"]}>
            <TandemFormPage />
          </MemoryRouter>
        </SessionProvider>
      </LocaleProvider>
    </DataProviderProvider>,
  );
  await screen.findByLabelText("First name");
  function fill(name: string, value: string) {
    fireEvent.change(container.querySelector('[name="' + name + '"]')!, { target: { value } });
  }
  for (const [name, value] of Object.entries({
    firstName: "Demo", lastName: "Visitor", email: "demo@example.org", gender: "Female",
    countryOfOrigin: "PL", departureDate: "2030-06-30",
  })) fill(name, value);
  if (!classic) await user.click(screen.getByText("Continue"));
  for (const [field, language] of [["offeredLanguages", "Polish"], ["requestedLanguages", "English"]]) {
    fill(field, language);
    const group = container.querySelector('[name="' + field + '"]')!.closest(".language-picker")!;
    fireEvent.click(group.querySelector("button")!);
  }
  fill("offeredLanguageLevels.pl", "5");
  if (!classic) {
    fireEvent.submit(container.querySelector("form")!);
    expect(submit).not.toHaveBeenCalled();
    const advance = async () => {
      const button = screen.getByText("Continue");
      if (mode === "click") await user.click(button);
      else {
        button.focus();
        await user.keyboard(mode === "Space" ? " " : "{Enter}");
      }
      expect(submit).not.toHaveBeenCalled();
      expect(screen.getByText("Step 3 of 3")).toBeVisible();
    };
    await advance();
    await user.click(screen.getByText("Back"));
    await advance();
  }
  expect(screen.getByText("privacy policy")).toBeVisible();
  await user.click(screen.getByLabelText("Same-gender partner only"));
  await user.click(screen.getByText("Submit registration"));
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  expect(submit.mock.calls[0][0]).toMatchObject({
    offeredLanguages: ["pl"], offeredLanguageLevels: { pl: "5" }, requestedLanguages: ["en"], sameGenderOnly: true,
  });
});

describe("Tandem step gating", () => {
  it("does not allow a direct Step 1 to Step 3 jump", async () => {
    const user = userEvent.setup();
    render(
      <DataProviderProvider provider={new DemoDataProvider()}>
        <LocaleProvider>
          <SessionProvider>
            <MemoryRouter>
              <TandemFormPage />
            </MemoryRouter>
          </SessionProvider>
        </LocaleProvider>
      </DataProviderProvider>,
    );

    expect(await screen.findByText("Step 1 of 3")).toBeInTheDocument();
    const preferences = screen.getByRole("button", { name: "3. Preferences" });
    expect(preferences).toBeDisabled();
    await user.click(preferences);
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
    expect(screen.getByLabelText("First name")).toBeInTheDocument();
  });
});
