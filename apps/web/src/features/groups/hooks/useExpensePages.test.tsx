// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/lib/apiClient";
import { groupKeys } from "./queryKeys";
import { useExpensePages, type GroupDetailsData } from "./useGroups";

vi.mock("@/shared/lib/apiClient", () => ({ apiClient: { get: vi.fn() } }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it.each([false, true])("uses the group page only while it is fresh (invalidated %s)", async (invalidated) => {
  const client = new QueryClient();
  const group = { id: "home", expenses: [], hasOlderExpenses: false } as unknown as GroupDetailsData;
  client.setQueryData(groupKeys.detail(group.id), group);
  if (invalidated) await client.invalidateQueries({ queryKey: groupKeys.all });
  vi.mocked(apiClient.get).mockResolvedValue({
    data: { expenses: [{ id: "new" }], hasOlderExpenses: false },
  });
  const { result } = renderHook(() => useExpensePages(group), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  await waitFor(() => expect(result.current.data?.pages[0].expenses.length).toBe(invalidated ? 1 : 0));
  expect(apiClient.get).toHaveBeenCalledTimes(invalidated ? 1 : 0);
});
