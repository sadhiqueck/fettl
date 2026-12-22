import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("normalizes whitespace around the API URL used by HTTP and chat", async () => {
  vi.stubEnv("VITE_API_URL", " https://api.example.test/ ");

  const { apiClient } = await import("./apiClient");

  expect(apiClient.defaults.baseURL).toBe("https://api.example.test");
});
