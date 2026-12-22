// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import LandingPage from "./LandingPage";

afterEach(cleanup);

function renderLandingPage() {
  render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
}

it("updates the selected total and equal share, including an empty selection", () => {
  renderLandingPage();
  const preview = within(
    screen.getByRole("group", { name: "Interactive expense preview" }),
  );
  expect(preview.getByText("₹13,200")).toBeTruthy();
  expect(preview.getByText("₹3,300")).toBeTruthy();

  const cab = preview.getByRole("checkbox", { name: /Airport cab/ });
  fireEvent.click(cab);
  expect(preview.getByText("₹12,000")).toBeTruthy();
  expect(preview.getByText("₹3,000")).toBeTruthy();

  fireEvent.click(preview.getByText("Beachside dinner"));
  fireEvent.click(preview.getByText("Villa booking"));
  expect(preview.getAllByText("₹0")).toHaveLength(2);
  fireEvent.click(cab);
  expect(preview.getByText("₹300")).toBeTruthy();
});

it("links visitors to account creation, sign-in and the standalone demo", () => {
  renderLandingPage();
  const hero = within(screen.getByRole("region", { name: /Split expenses/ }));
  expect(
    hero.getByRole("link", { name: "Get started" }).getAttribute("href"),
  ).toBe("/signup");
  expect(
    hero.getByRole("link", { name: "Try the demo" }).getAttribute("href"),
  ).toBe("/demo");
  expect(
    screen.getByRole("link", { name: "Sign in" }).getAttribute("href"),
  ).toBe("/login");
});

it("lets people explore the feature previews with the keyboard", () => {
  renderLandingPage();
  for (const [name, text] of [
    ["Group chat", "Keep the receipt with the conversation."],
    ["Settle up", "Awaiting your confirmation"],
    ["Analytics", "Group spending"],
    ["Split bills", "Split the bill your way."],
  ]) {
    fireEvent.keyDown(screen.getByRole("tab", { name }), { key: "Enter" });
    expect(within(screen.getByRole("tabpanel", { name })).getByText(text)).toBeTruthy();
  }
});

it("returns focus to the menu toggle after Escape", () => {
  renderLandingPage();
  const toggle = screen.getByRole("button", { name: "Open menu" });
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  const link = screen.getByRole("link", { name: "How it works" });
  link.focus();
  fireEvent.keyDown(link, { key: "Escape" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(toggle);
});
