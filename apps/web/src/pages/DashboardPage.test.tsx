// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import DashboardPage from "./DashboardPage";

vi.mock("@/features/groups/hooks/useGroups", () => ({
  useGroups: () => ({
    data: ["Home", "Trip"].map((name, i) => ({
      id: String(i), name, category: name, members: [{ name: i ? "Anu" : "Ravi" }],
      preview: i ? "Anu: Tea?" : "Ravi: Rent", lastActivity: "2026-03-14T12:00:00Z",
      userBalance: i ? -25 : 50,
    })),
  }),
}));
vi.mock("@/features/groups/components/AddExpenseModal", () => ({
  AddExpenseModal: ({ groupName }: { groupName: string }) => <h2>Editing {groupName}</h2>,
}));

afterEach(cleanup);

it("searches by member and opens a group expense without following the chat link", async () => {
  render(<MemoryRouter><DashboardPage /></MemoryRouter>);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "anu" } });
  expect(screen.queryByText("Ravi: Rent")).toBeNull();
  expect(screen.getByRole("link").getAttribute("href")).toBe("/groups/1");
  fireEvent.click(screen.getByRole("button", { name: "Add expense in Trip" }));
  expect(await screen.findByText("Editing Trip")).toBeTruthy();
});

it("lets the user choose a group from the primary action", async () => {
  render(<MemoryRouter><DashboardPage /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Add expense" }));
  fireEvent.click(screen.getByRole("button", { name: "Home" }));
  expect(await screen.findByText("Editing Home")).toBeTruthy();
});
