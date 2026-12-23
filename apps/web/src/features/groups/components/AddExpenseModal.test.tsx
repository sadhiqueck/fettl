// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AddExpenseModal } from "./AddExpenseModal";

const mocks = vi.hoisted(() => ({
  saveProfile: vi.fn(),
  add: vi.fn(),
}));

vi.mock("@/shared/hooks/useUser", () => ({
  useUserProfile: () => ({ data: { id: "me", vpa: null } }),
  useUpdateProfile: () => ({ mutate: mocks.saveProfile, isPending: false }),
}));
vi.mock("@/shared/hooks/useUpload", () => ({
  useUpload: () => ({ uploadFile: vi.fn(), isUploading: false }),
}));
vi.mock("../hooks/useExpense", () => ({
  useAddExpense: () => ({ mutate: mocks.add, isPending: false }),
}));
vi.mock("../hooks/useExpenseActions", () => ({
  useUpdateExpense: () => ({ mutate: vi.fn(), isPending: false }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("offers an optional UPI ID when the expense creator is the payer", () => {
  render(
    <AddExpenseModal
      isOpen
      onClose={() => {}}
      groupId="group"
      groupName="Weekend away"
      members={[
        { id: "me", name: "Rahul", avatarUrl: null, initial: "R", color: "" },
        { id: "friend", name: "Aisha", avatarUrl: null, initial: "A", color: "" },
      ]}
    />,
  );

  expect(screen.getByText("Make settling up easier")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("What was it for?"), {
    target: { value: "Dinner" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add UPI ID" }));
  fireEvent.change(screen.getByLabelText("Your UPI ID"), {
    target: { value: "bad-id" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByRole("alert").textContent).toMatch(/name@bank/);
  expect(mocks.saveProfile).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("Your UPI ID"), {
    target: { value: " rahul@upi " },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(mocks.saveProfile).toHaveBeenCalledWith(
    { vpa: "rahul@upi" },
    expect.objectContaining({ onSuccess: expect.any(Function) }),
  );
  expect((screen.getByLabelText("What was it for?") as HTMLInputElement).value).toBe("Dinner");

  fireEvent.change(screen.getByLabelText("Paid by"), {
    target: { value: "friend" },
  });
  expect(screen.queryByText("Make settling up easier")).toBeNull();
});

it("shows item errors inline and submits the assigned shares in paise", () => {
  render(
    <AddExpenseModal isOpen onClose={() => {}} groupId="g" groupName="Flat"
      members={["me", "Anu"].map((id) => ({ id, name: id, initial: id[0], color: "", avatarUrl: null }))} />
  );
  fireEvent.change(screen.getByLabelText("What was it for?"), { target: { value: "Lunch" } });
  fireEvent.change(screen.getByLabelText("Split method"), { target: { value: "ITEMIZED" } });
  const submit = screen.getByRole("button", { name: "Add expense" });
  fireEvent.click(submit);
  expect(screen.getByText("Choose who shared this item.")).toBeTruthy();
  expect(mocks.add).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Item 1", { selector: "input" }), { target: { value: "Tea" } });
  fireEvent.change(screen.getByLabelText("Price (₹)"), { target: { value: "10.01" } });
  fireEvent.click(screen.getByRole("button", { name: "Everyone" }));
  fireEvent.click(submit);
  expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({
    amount: 1001, splitMethod: "ITEMIZED",
    splits: [{ userId: "me", amount: 501 }, { userId: "Anu", amount: 500 }],
    itemization: { items: [{ name: "Tea", price: 1001, people: ["me", "Anu"] }], tax: 0, tip: 0 },
  }), expect.anything());
});
