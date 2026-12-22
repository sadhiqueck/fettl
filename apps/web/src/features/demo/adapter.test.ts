import { expect, it, vi } from "vitest";
import type { GroupDetailsData } from "@/features/groups/hooks/useGroups";

it("keeps demo payments local and restores sample balances on a fresh load", async () => {
  vi.doMock("./mode", () => ({ isDemo: true }));
  const { apiClient } = await import("@/shared/lib/apiClient");
  const readGroup = async () =>
    (await apiClient.get<{ group: GroupDetailsData }>("/groups/goa")).data.group;
  const before = await readGroup();
  const payment = before.pendingPayments[0];
  await apiClient.patch(`/groups/goa/settlements/${payment.id}`, {
    status: "CONFIRMED",
  });
  const after = await readGroup();
  expect(after.userBalance).toBe(before.userBalance - payment.amount);
  expect(after.pendingPayments).toHaveLength(0);
  expect(after.balances.reduce((sum, member) => sum + member.balance, 0)).toBe(0);
  await expect(apiClient.post("/auth/logout")).rejects.toThrow("unavailable");
  vi.resetModules();
  const fresh = await import("@/shared/lib/apiClient");
  expect((await fresh.apiClient.get("/groups/goa")).data.group.userBalance)
    .toBe(before.userBalance);
});
