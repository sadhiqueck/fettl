import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

const source = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const origin = "https://fettl.test";

function worker(windows = [], registration = {}) {
  const handlers = {};
  const clients = { matchAll: async () => windows, openWindow: vi.fn() };
  const self = {
    clients, registration, location: { origin },
    addEventListener: (type, listener) => { handlers[type] = listener; },
  };
  runInNewContext(source, { self, URL });
  function dispatch(type, event) {
    let done;
    handlers[type]({ ...event, waitUntil: (promise) => { done = promise; } });
    return done;
  }
  const click = (url) => dispatch("notificationclick", {
    notification: { data: { url }, close: vi.fn() },
  });
  return { clients, click, dispatch };
}

it.each(["/dashboard", "/groups/trip"])("opens the conversation even from %s", async (path) => {
  const focus = vi.fn();
  const navigate = vi.fn().mockResolvedValue({ focus });
  const { clients, click } = worker([{ url: origin + path, navigate }]);
  await click("/groups/trip");
  expect(navigate).toHaveBeenCalledWith(origin + "/groups/trip");
  expect(focus).toHaveBeenCalled();
  expect(clients.openWindow).not.toHaveBeenCalled();
});

it("handles a cold start, a closed tab or an unsafe destination", async () => {
  const cold = worker();
  await cold.click("/groups/food");
  expect(cold.clients.openWindow).toHaveBeenCalledWith(origin + "/groups/food");
  const { clients, click } = worker([{ url: origin, navigate: vi.fn().mockRejectedValue(new Error()) }]);
  await click("/groups/food");
  expect(clients.openWindow).toHaveBeenCalledWith(origin + "/groups/food");
  await click("https://other.test/groups/food");
  expect(clients.openWindow).toHaveBeenLastCalledWith(origin + "/");
});
