// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AddExpenseModal } from "./AddExpenseModal";

const mocks = vi.hoisted(() => ({
  saveProfile: vi.fn(),
}));

vi.mock("@/shared/hooks/useUser", () => ({
  useUserProfile: () => ({ data: { id: "me", vpa: null } }),
  useUpdateProfile: () => ({ mutate: mocks.saveProfile, isPending: false }),
}));
vi.mock("@/shared/hooks/useUpload", () => ({
  useUpload: () => ({ uploadFile: vi.fn(), isUploading: false }),
}));
vi.mock("../hooks/useExpense", () => ({
  useAddExpense: () => ({ mutate: vi.fn(), isPending: false }),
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
