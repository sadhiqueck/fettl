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

it("combines bursts by conversation, keeps three lines and resets on dismissal", async () => {
  const { tray, push } = notificationTray();
  const send = (body, tag = "chat:trip:me", url = "/groups/trip") =>
    push({ title: "Trip", body, tag, url });
  await Promise.all(["a", "b", "c", "d"].map((line) => send(line)));
  await send("other", "chat:home:me", "/groups/home");
  await send("new user", "chat:trip:other");
  await send("expense", null);
  expect(tray.size).toBe(4);
  expect([...tray].find((n) => n.tag === "chat:trip:me")).toMatchObject({
    title: "Trip · 4 messages", body: "b\nc\nd", data: { url: "/groups/trip", count: 4 },
  });
  expect([...tray].find((n) => !n.tag).body).toBe("expense");
  tray.clear();
  await send("fresh");
  expect([...tray][0].data.count).toBe(1);
});

it("still notifies when history is unavailable", async () => {
  const showNotification = vi.fn();
  const { dispatch } = worker([], { showNotification });
  await dispatch("push", { data: { json: () => ({ tag: "chat:g:u", body: "hi", url: "/groups/g" }) } });
  expect(showNotification).toHaveBeenCalledWith("Fettl", expect.objectContaining({ body: "hi", tag: "chat:g:u" }));
});

function notificationTray() {
  // Browsers always append untagged alerts. A Map keyed by undefined would
  // incorrectly make a broken implementation look like it was grouping them.
  const tray = new Set();
  const registration = {
    getNotifications: async ({ tag } = {}) => [...tray].filter((n) => !tag || n.tag === tag),
    showNotification: vi.fn(async (title, options) => {
      if (options.tag) {
        for (const old of tray) if (old.tag === options.tag) old.close();
      }
      const entry = { title, ...options, close: () => tray.delete(entry) };
      tray.add(entry);
    }),
  };
  const { dispatch } = worker([], registration);
  const push = (payload) => dispatch("push", { data: { json: () => payload } });
  return { tray, registration, push };
}

it("groups untagged 'New message in' pushes by group link, even across a burst", async () => {
  const { tray, push } = notificationTray();
  const chat = { title: "New message in Hshs", url: "/groups/abc" };
  await Promise.all(["one", "two", "three"].map((body) => push({ ...chat, body })));
  expect([...tray]).toMatchObject([{
    title: "Hshs · 3 messages", body: "one\ntwo\nthree", data: { url: chat.url, count: 3 },
  }]);
  await push({ ...chat, url: "/groups/another", body: "same name" });
  await push({ title: "New group expense", url: chat.url, body: "Dinner" });
  await push({ title: "New group expense", url: chat.url, body: "Lunch" });
  expect(tray.size).toBe(4);
});

it("replaces old standalone alerts only after successfully showing the grouped alert", async () => {
  const { tray, registration, push } = notificationTray();
  const url = "/groups/abc";
  const title = "New message in Hshs";
  await registration.showNotification(title, { body: "first", data: { url } });
  await registration.showNotification(title, { body: "second", data: { url } });
  await registration.showNotification("New group expense", { body: "Tea", data: { url } });
  registration.showNotification.mockRejectedValueOnce(new Error("Unavailable"));
  await expect(push({ title, url, body: "third" })).rejects.toThrow("Unavailable");
  expect(tray.size).toBe(3);
  await push({ title, url, body: "third" });
  expect([...tray]).toMatchObject([
    { title: "New group expense" },
    { title: "Hshs · 3 messages", body: "first\nsecond\nthird" },
  ]);
});

it("does not copy unscoped messages into a recipient's notification after an API upgrade", async () => {
  const { tray, push } = notificationTray();
  const url = "/groups/abc";
  await push({ title: "New message in Hshs", url, body: "old" });
  await push({ title: "Hshs", tag: "chat:abc:me", url, body: "new" });
  expect([...tray]).toMatchObject([{ tag: "chat:abc:me", body: "new", data: { count: 1 } }]);
});
